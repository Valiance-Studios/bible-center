import type {BookmarkCollection, DeleteCollectionRequest, DeleteCollectionResult} from '@bible-center/core';
import type {NewAnnotation} from './annotations';

import {
  collection,
  doc,
  getCountFromServer,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

import {httpsCallable} from 'firebase/functions';
import {annotationsOf, removeAnnotations} from './annotations';
import {functions} from './functions';
import {db} from './firestore';
import {fetchFromServer} from './serverQuery';
import {addToCount, addToCounts, readUserRecord} from './userRecord';

/** A collection with how many bookmarks it holds, as the bookmark popover and My verses' picker show it. */
export interface CollectionSummary extends BookmarkCollection {
  bookmarkCount: number;
}

/** A bookmark before it is put in a collection. */
export type NewBookmark = Omit<NewAnnotation, 'type' | 'collectionId'>;

/** Mirrors `users/{uid}/collections` in `firestore.rules`. */
function collectionsOf(uid: string) {
  return collection(db, 'users', uid, 'collections');
}

/** A new collection's id, made here so a collection named in the bookmark popover can be saved with its first bookmark. */
export function newCollectionId(uid: string): string {
  return doc(collectionsOf(uid)).id;
}

/** Only bookmarks have a `collectionId`, so this counts the collection's bookmarks. */
async function countBookmarksIn(uid: string, collectionId: string): Promise<number> {
  const snapshot = await getCountFromServer(query(annotationsOf(uid), where('collectionId', '==', collectionId)));

  return snapshot.data().count;
}

/** A user's collections, oldest first, each with its bookmark count. */
export async function listCollections(uid: string): Promise<CollectionSummary[]> {
  const documents = await fetchFromServer(query(collectionsOf(uid), orderBy('createdAt')));

  return Promise.all(
    documents.map(async (document) => ({
      id: document.id,
      name: String(document.get('name')),
      bookmarkCount: await countBookmarksIn(uid, document.id),
    })),
  );
}

/** Adds an empty collection, counting it on the user's record. Rejects with `WriteLimitError` once they have as many as allowed. */
export async function createCollection(uid: string, name: string): Promise<string> {
  const reference = doc(collectionsOf(uid));

  await runTransaction(db, async (transaction) => {
    const record = await readUserRecord(transaction, uid);

    addToCount(transaction, uid, record, 'collections');
    transaction.set(reference, {name, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
  });

  return reference.id;
}

export async function renameCollection(uid: string, collectionId: string, name: string): Promise<void> {
  await updateDoc(doc(collectionsOf(uid), collectionId), {name, updatedAt: serverTimestamp()});
}

/**
 * Adds a bookmark to a collection, creating the collection in the same transaction if it does not exist yet: the
 * default one for a user's first bookmark, or one just named in the bookmark popover. Rejects with `WriteLimitError`
 * when either limit is reached, writing nothing.
 */
export async function addBookmark(uid: string, bookmark: NewBookmark, target: BookmarkCollection): Promise<void> {
  const collectionRef = doc(collectionsOf(uid), target.id);

  await runTransaction(db, async (transaction) => {
    const record = await readUserRecord(transaction, uid);
    const isNew = !(await transaction.get(collectionRef)).exists();

    addToCounts(transaction, uid, record, isNew ? ['collections', 'annotations'] : ['annotations']);

    if (isNew) {
      transaction.set(collectionRef, {name: target.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp()});
    }

    transaction.set(doc(annotationsOf(uid)), {
      ...bookmark,
      type: 'bookmark',
      collectionId: target.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

/**
 * Saves the bookmark popover's changes: the selection added to each collection in `addTo`, then the bookmarks in
 * `removes` removed. One after another, since the rules accept one change to the count per write. Adding first means a
 * change that stops partway has lost nothing.
 */
export async function saveBookmarks(
  uid: string,
  bookmark: NewBookmark,
  addTo: readonly BookmarkCollection[],
  removes: readonly string[],
): Promise<void> {
  for (const target of addTo) {
    await addBookmark(uid, bookmark, target);
  }

  await removeAnnotations(uid, removes);
}

const callDeleteCollection = httpsCallable<DeleteCollectionRequest, DeleteCollectionResult>(
  functions,
  'deleteCollection',
);

/**
 * Deletes a collection and its bookmarks through the `deleteCollection` function, since the rules accept only one
 * change to the annotation count per write. Bookmarks of the same verses in other collections stay.
 */
export async function deleteCollection(collectionId: string): Promise<DeleteCollectionResult> {
  return (await callDeleteCollection({collectionId})).data;
}
