import type {Firestore} from 'firebase/firestore';

import {describe, it} from 'vite-plus/test';
import {assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {ALICE, BOB, createCounted, dbFor, MALLORY, useRulesTestEnvironment} from './support';

function collectionsOf(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'collections');
}

/** A valid new collection. */
function newCollection(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {name: 'Comfort', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...overrides};
}

/** A bookmark on John 3:16 in a collection. */
function bookmark(collectionId: string): Record<string, unknown> {
  return {
    type: 'bookmark',
    collectionId,
    chapterId: '43003',
    startVerse: '43003016',
    endVerse: '43003016',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

/** Adds a collection the way the app does, counting it on the owner's record. */
function addCollection(db: Firestore, uid: string, id: string, data = newCollection()) {
  return createCounted(doc(collectionsOf(db, uid), id), data, 'collectionCount');
}

/** A first bookmark as the app saves it: its collection, the bookmark and both counts in one write. */
function addFirstBookmark(db: Firestore, uid: string, collectionId: string) {
  const batch = writeBatch(db);

  batch.set(doc(collectionsOf(db, uid), collectionId), newCollection({name: 'Bookmarks'}));
  batch.set(doc(collection(db, 'users', uid, 'annotations')), bookmark(collectionId));
  batch.set(doc(db, 'users', uid), {collectionCount: increment(1), annotationCount: increment(1)}, {merge: true});

  return batch.commit();
}

useRulesTestEnvironment(async (db) => {
  await setDoc(doc(db, 'users', ALICE), {collectionCount: 1, annotationCount: 0});
  await setDoc(doc(db, 'users', ALICE, 'collections', 'comfort'), {name: 'Comfort'});
  await setDoc(doc(db, 'users', BOB), {collectionCount: 100});
  await setDoc(doc(db, 'users', BOB, 'collections', 'bobs'), {name: 'Bob only'});
});

describe('collections', () => {
  it('lets a member make, list and rename their own', async () => {
    const db = dbFor(ALICE);

    await assertSucceeds(addCollection(db, ALICE, 'prayer'));
    await assertSucceeds(getDocs(collectionsOf(db, ALICE)));
    await assertSucceeds(
      updateDoc(doc(collectionsOf(db, ALICE), 'comfort'), {name: 'Hard days', updatedAt: serverTimestamp()}),
    );
  });

  it("never lets one user reach another user's", async () => {
    const db = dbFor(MALLORY);

    await assertFails(getDocs(collectionsOf(db, ALICE)));
    await assertFails(getDoc(doc(collectionsOf(db, ALICE), 'comfort')));
    await assertFails(addCollection(db, ALICE, 'mine'));
    await assertFails(
      updateDoc(doc(collectionsOf(db, ALICE), 'comfort'), {name: 'Mine', updatedAt: serverTimestamp()}),
    );
  });

  it('requires a verified email', async () => {
    await assertFails(addCollection(dbFor(ALICE, false), ALICE, 'prayer'));
    await assertFails(getDocs(collectionsOf(dbFor(ALICE, false), ALICE)));
  });

  it.each([
    ['an empty name', {name: ''}],
    ['a name over 50 characters', {name: 'x'.repeat(51)}],
    ['a name with spaces around it', {name: ' Comfort '}],
    ['a name with doubled spaces', {name: 'Hard  days'}],
    ['a name that is not text', {name: 7}],
    ['an extra field', {color: 'red'}],
    ['a client-chosen time', {createdAt: new Date(0)}],
  ])('rejects %s', async (_, overrides) => {
    await assertFails(addCollection(dbFor(ALICE), ALICE, 'prayer', newCollection(overrides)));
  });

  it('accepts a name of 50 characters', async () => {
    await assertSucceeds(addCollection(dbFor(ALICE), ALICE, 'prayer', newCollection({name: 'x'.repeat(50)})));
  });

  it('rejects an id the app would not make', async () => {
    await assertFails(addCollection(dbFor(ALICE), ALICE, 'not-an-id'));
  });

  it('only lets the name change', async () => {
    const comfort = doc(collectionsOf(dbFor(ALICE), ALICE), 'comfort');

    await assertFails(updateDoc(comfort, {name: '', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(comfort, {name: 'New'}));
    await assertFails(updateDoc(comfort, {createdAt: serverTimestamp(), updatedAt: serverTimestamp()}));
  });

  it('leaves deleting to the deleteCollection function', async () => {
    const db = dbFor(ALICE);

    await assertFails(deleteDoc(doc(collectionsOf(db, ALICE), 'comfort')));

    const batch = writeBatch(db);

    batch.delete(doc(collectionsOf(db, ALICE), 'comfort'));
    batch.set(doc(db, 'users', ALICE), {collectionCount: 0, collectionChange: 'comfort'}, {merge: true});
    await assertFails(batch.commit());
  });
});

describe('collection limits', () => {
  it("counts each one on the owner's record, in the same write", async () => {
    const db = dbFor(ALICE);

    await assertFails(setDoc(doc(collectionsOf(db, ALICE), 'prayer'), newCollection()));
    await assertSucceeds(addCollection(db, ALICE, 'prayer'));
  });

  it('refuses one past the limit', async () => {
    await assertFails(addCollection(dbFor(BOB), BOB, 'more'));
  });
});

describe('bookmarks in collections', () => {
  it("saves someone's first bookmark with its collection, in one write", async () => {
    await assertSucceeds(addFirstBookmark(dbFor(MALLORY), MALLORY, 'default'));
  });

  it('accepts a bookmark in a collection the user has', async () => {
    const db = dbFor(ALICE);

    await assertSucceeds(
      createCounted(doc(collection(db, 'users', ALICE, 'annotations')), bookmark('comfort'), 'annotationCount'),
    );
  });

  it("refuses a bookmark in someone else's collection", async () => {
    const db = dbFor(ALICE);

    await assertFails(
      createCounted(doc(collection(db, 'users', ALICE, 'annotations')), bookmark('bobs'), 'annotationCount'),
    );
  });

  it('refuses a new collection past the limit, even with its first bookmark', async () => {
    await assertFails(addFirstBookmark(dbFor(BOB), BOB, 'default'));
  });
});
