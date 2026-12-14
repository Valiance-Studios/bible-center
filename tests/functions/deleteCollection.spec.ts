import {beforeEach, describe, expect, it} from 'vite-plus/test';
import {requireWriter} from '../../apps/functions/src/caller.ts';
import {deleteCollection, parseDeleteCollectionRequest} from '../../apps/functions/src/deleteCollection.ts';
import {db} from '../../apps/functions/src/firebase.ts';
import {callerAuth, createAccount, useCleanEmulators} from './support.ts';

useCleanEmulators();

const VERSE = {chapterId: '19023', startVerse: '19023004', endVerse: '19023004'};

async function exists(path: string): Promise<boolean> {
  return (await db.doc(path).get()).exists;
}

async function seedBookmarks(uid: string, collectionId: string, count: number): Promise<void> {
  const batch = db.batch();

  for (let index = 0; index < count; index += 1) {
    batch.set(db.doc(`users/${uid}/annotations/${collectionId}-${index}`), {
      type: 'bookmark',
      collectionId,
      ...VERSE,
    });
  }

  await batch.commit();
}

describe('requireWriter', () => {
  it('lets through a verified account that is not blocked', async () => {
    await expect(requireWriter(callerAuth('abc', 'grace@example.com'))).resolves.toEqual({
      uid: 'abc',
      verifiedEmail: 'grace@example.com',
    });
  });

  it('turns away the signed out, the unverified and the blocked', async () => {
    await expect(requireWriter(undefined)).rejects.toMatchObject({code: 'unauthenticated'});
    await expect(requireWriter(callerAuth('abc', 'grace@example.com', false))).rejects.toMatchObject({
      code: 'permission-denied',
    });

    await db.doc('blockedUsers/abc').set({email: 'grace@example.com'});
    await expect(requireWriter(callerAuth('abc', 'grace@example.com'))).rejects.toMatchObject({
      code: 'permission-denied',
    });
  });
});

describe('parseDeleteCollectionRequest', () => {
  it('takes a collection id', () => {
    expect(parseDeleteCollectionRequest({collectionId: 'default'})).toEqual({collectionId: 'default'});
  });

  it.each([
    ['nothing', undefined],
    ['no id', {}],
    ['an id that is not text', {collectionId: 7}],
    ['a path', {collectionId: '../annotations/x'}],
  ])('refuses %s', (_, data) => {
    expect(() => parseDeleteCollectionRequest(data)).toThrow(expect.objectContaining({code: 'invalid-argument'}));
  });
});

describe('deleteCollection', () => {
  let grace: string;
  let other: string;

  beforeEach(async () => {
    grace = await createAccount('grace');
    other = await createAccount('other');

    await db.doc(`users/${grace}`).set({annotationCount: 8, collectionCount: 2});
    await db.doc(`users/${grace}/collections/comfort`).set({name: 'Comfort'});
    await db.doc(`users/${grace}/collections/default`).set({name: 'Bookmarks'});
    await seedBookmarks(grace, 'comfort', 5);
    // The same verse in another collection, and a highlight, which stay.
    await seedBookmarks(grace, 'default', 1);
    await db.doc(`users/${grace}/annotations/highlight`).set({type: 'highlight', color: 'green', ...VERSE});
    // Someone else's collection with the same id.
    await db.doc(`users/${other}/collections/comfort`).set({name: 'Comfort'});
    await seedBookmarks(other, 'comfort', 1);
  });

  it('deletes the collection and its bookmarks, lowering both counts', async () => {
    await expect(deleteCollection({uid: grace, verifiedEmail: null}, {collectionId: 'comfort'})).resolves.toEqual({
      deletedBookmarks: 5,
    });

    expect(await exists(`users/${grace}/collections/comfort`)).toBe(false);
    expect((await db.collection(`users/${grace}/annotations`).where('collectionId', '==', 'comfort').get()).size).toBe(
      0,
    );
    expect((await db.doc(`users/${grace}`).get()).data()).toEqual({annotationCount: 3, collectionCount: 1});
  });

  it('keeps the same verses in other collections, other annotations and other accounts', async () => {
    await deleteCollection({uid: grace, verifiedEmail: null}, {collectionId: 'comfort'});

    expect(await exists(`users/${grace}/collections/default`)).toBe(true);
    expect(await exists(`users/${grace}/annotations/default-0`)).toBe(true);
    expect(await exists(`users/${grace}/annotations/highlight`)).toBe(true);
    expect(await exists(`users/${other}/collections/comfort`)).toBe(true);
    expect(await exists(`users/${other}/annotations/comfort-0`)).toBe(true);
  });

  it('works through more bookmarks than one batch holds', async () => {
    await deleteCollection({uid: grace, verifiedEmail: null}, {collectionId: 'comfort'}, 2);

    expect((await db.collection(`users/${grace}/annotations`).where('collectionId', '==', 'comfort').get()).size).toBe(
      0,
    );
    expect((await db.doc(`users/${grace}`).get()).get('annotationCount')).toBe(3);
  });

  it('never lowers a count below none, as for bookmarks from before counts', async () => {
    await db.doc(`users/${grace}`).set({annotationCount: 2, collectionCount: 0});
    await deleteCollection({uid: grace, verifiedEmail: null}, {collectionId: 'comfort'});

    expect((await db.doc(`users/${grace}`).get()).data()).toEqual({annotationCount: 0, collectionCount: 0});
  });

  it('says when the collection no longer exists', async () => {
    await expect(deleteCollection({uid: grace, verifiedEmail: null}, {collectionId: 'missing'})).rejects.toMatchObject({
      code: 'not-found',
    });
  });
});
