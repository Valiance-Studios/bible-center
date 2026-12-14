import type {DeleteCollectionRequest, DeleteCollectionResult} from '@bible-center/core';
import type {AccountHolder} from './caller.ts';

import {HttpsError} from 'firebase-functions/v2/https';
import {db} from './firebase.ts';

/** Bookmarks deleted in one transaction. Firestore takes up to 500 writes in one, and the user's record is one more. */
export const DELETE_BATCH_SIZE = 499;

/**
 * The request as sent, checked, since anything can arrive over the network. Ids are Firestore's own or `default`;
 * keep in sync with `isCollectionId` in `firestore.rules`.
 */
export function parseDeleteCollectionRequest(data: unknown): DeleteCollectionRequest {
  const {collectionId} = (data ?? {}) as Record<string, unknown>;

  if (typeof collectionId !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(collectionId)) {
    throw new HttpsError('invalid-argument', 'Name the collection to delete.');
  }

  return {collectionId};
}

/** A count lowered by `by`, never below 0, as for documents made before counts. */
function lowered(count: unknown, by: number): number {
  return typeof count === 'number' ? Math.max(0, count - by) : 0;
}

/**
 * Deletes up to a batch of the collection's bookmarks in one transaction, lowering the user's `annotationCount` by as
 * many, and says how many it deleted.
 */
async function deleteBookmarkBatch(uid: string, collectionId: string, batchSize: number): Promise<number> {
  const userRef = db.doc(`users/${uid}`);
  const bookmarks = db
    .collection(`users/${uid}/annotations`)
    .where('collectionId', '==', collectionId)
    .limit(batchSize);

  return db.runTransaction(async (transaction) => {
    const [record, found] = await Promise.all([transaction.get(userRef), transaction.get(bookmarks)]);

    for (const bookmark of found.docs) {
      transaction.delete(bookmark.ref);
    }

    if (record.exists && found.size > 0) {
      transaction.update(userRef, {annotationCount: lowered(record.get('annotationCount'), found.size)});
    }

    return found.size;
  });
}

/**
 * Deletes one of the caller's collections and every bookmark in it. The same verses bookmarked in other collections
 * are other documents, so they stay. The bookmarks go first, so a failure partway leaves the collection to delete
 * again. Then the collection goes, after which the rules refuse bookmarks in it, and a last sweep catches any added
 * meanwhile. Only the caller's own collections are reachable, since they are under `users/{uid}`.
 */
export async function deleteCollection(
  {uid}: AccountHolder,
  {collectionId}: DeleteCollectionRequest,
  batchSize = DELETE_BATCH_SIZE,
): Promise<DeleteCollectionResult> {
  const userRef = db.doc(`users/${uid}`);
  const collectionRef = db.doc(`users/${uid}/collections/${collectionId}`);

  if (!(await collectionRef.get()).exists) {
    throw new HttpsError('not-found', 'That collection no longer exists.');
  }

  let deletedBookmarks = 0;

  const sweep = async () => {
    let deleted: number;

    do {
      deleted = await deleteBookmarkBatch(uid, collectionId, batchSize);
      deletedBookmarks += deleted;
    } while (deleted === batchSize);
  };

  await sweep();
  await db.runTransaction(async (transaction) => {
    const [record, collection] = await Promise.all([transaction.get(userRef), transaction.get(collectionRef)]);

    if (!collection.exists) {
      return;
    }

    transaction.delete(collectionRef);

    if (record.exists) {
      transaction.update(userRef, {collectionCount: lowered(record.get('collectionCount'), 1)});
    }
  });
  await sweep();

  return {deletedBookmarks};
}
