/**
 * Puts every bookmark saved before collections into the user's default collection, "Bookmarks", creating it where
 * needed. The app treats a bookmark without a collection as in the default one, so this only makes the stored data
 * match what people already see. `migrate-bookmark-collections.ts` runs it against a hosted project.
 */
import type {DocumentReference, Firestore} from 'firebase-admin/firestore';

import {FieldValue} from 'firebase-admin/firestore';
import {DEFAULT_COLLECTION_ID, DEFAULT_COLLECTION_NAME} from '../packages/core/src/collections.ts';

/** The gRPC status Firestore answers with when a write's precondition fails. */
const FAILED_PRECONDITION = 9;

export interface BookmarkCollectionsResult {
  /** Bookmarks that had no collection. */
  found: number;
  /** Of those, the ones put in the default collection. Zero on a dry run. */
  updated: number;
  /** Ones that changed while this ran, such as a person removing it, and were left as they are. */
  skipped: number;
  /** Default collections made for users who had none. Zero on a dry run. */
  collectionsCreated: number;
}

/** Makes the user's default collection unless they have one, counting it on their record. Says whether it made it. */
async function ensureDefaultCollection(db: Firestore, user: DocumentReference): Promise<boolean> {
  const collection = user.collection('collections').doc(DEFAULT_COLLECTION_ID);

  return db.runTransaction(async (transaction) => {
    const [existing, record] = await Promise.all([transaction.get(collection), transaction.get(user)]);

    if (existing.exists) {
      return false;
    }

    const count: unknown = record.get('collectionCount');

    transaction.create(collection, {
      name: DEFAULT_COLLECTION_NAME,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.set(user, {collectionCount: (typeof count === 'number' ? count : 0) + 1}, {merge: true});

    return true;
  });
}

/** Finds the bookmarks with no collection, and puts them in the default one when `write` is set. */
export async function addBookmarkCollections(db: Firestore, write: boolean): Promise<BookmarkCollectionsResult> {
  // Listing document references also finds users whose own record was never written.
  const users = await db.collection('users').listDocuments();
  const writer = db.bulkWriter();
  const result: BookmarkCollectionsResult = {found: 0, updated: 0, skipped: 0, collectionsCreated: 0};

  writer.onWriteError((error) => {
    // A failed precondition means the person changed it meanwhile; their change stands.
    if (error.code === FAILED_PRECONDITION) {
      result.skipped += 1;

      return false;
    }

    return error.failedAttempts < 5;
  });

  for (const user of users) {
    const bookmarks = await user.collection('annotations').where('type', '==', 'bookmark').get();
    const unsorted = bookmarks.docs.filter((bookmark) => bookmark.get('collectionId') === undefined);

    result.found += unsorted.length;

    if (!write || unsorted.length === 0) {
      continue;
    }

    // The collection first, since the rules expect a bookmark's collection to exist.
    if (await ensureDefaultCollection(db, user)) {
      result.collectionsCreated += 1;
    }

    for (const bookmark of unsorted) {
      // Only if it is unchanged since it was read, so a bookmark someone just removed is not brought back.
      void writer
        .update(bookmark.ref, {collectionId: DEFAULT_COLLECTION_ID}, {lastUpdateTime: bookmark.updateTime})
        .then(() => {
          result.updated += 1;
        })
        .catch(() => {});
    }
  }

  await writer.close();

  return result;
}
