import {describe, expect, it} from 'vite-plus/test';
import {db} from '../../apps/functions/src/firebase.ts';
import {addBookmarkCollections} from '../../scripts/bookmark-collections-migration.ts';
import {useCleanEmulators} from '../functions/support.ts';

useCleanEmulators();

const VERSES = {chapterId: '19023', startVerse: '19023001', endVerse: '19023001'};

async function seed(): Promise<void> {
  await db.doc('users/alice').set({annotationCount: 4});
  await db.doc('users/alice/annotations/old1').set({type: 'bookmark', ...VERSES});
  await db.doc('users/alice/annotations/old2').set({type: 'bookmark', ...VERSES});
  await db.doc('users/alice/annotations/sorted').set({type: 'bookmark', collectionId: 'comfort', ...VERSES});
  await db.doc('users/alice/annotations/mark').set({type: 'highlight', color: 'green', ...VERSES});
  // Bob already made his default collection by bookmarking after the release.
  await db.doc('users/bob').set({annotationCount: 2, collectionCount: 1});
  await db.doc('users/bob/collections/default').set({name: 'Saved'});
  await db.doc('users/bob/annotations/old').set({type: 'bookmark', ...VERSES});
  // An account whose own record was never written still has its bookmarks found.
  await db.doc('users/carol/annotations/old').set({type: 'bookmark', ...VERSES});
}

async function collectionOf(path: string): Promise<unknown> {
  return (await db.doc(path).get()).get('collectionId');
}

describe('addBookmarkCollections', () => {
  it('only counts on a dry run', async () => {
    await seed();

    expect(await addBookmarkCollections(db, false)).toEqual({found: 4, updated: 0, skipped: 0, collectionsCreated: 0});
    expect(await collectionOf('users/alice/annotations/old1')).toBeUndefined();
    expect((await db.doc('users/alice/collections/default').get()).exists).toBe(false);
  });

  it('puts bookmarks with no collection in Bookmarks, making it where needed, and leaves everything else', async () => {
    await seed();

    expect(await addBookmarkCollections(db, true)).toEqual({found: 4, updated: 4, skipped: 0, collectionsCreated: 2});
    expect(await collectionOf('users/alice/annotations/old1')).toBe('default');
    expect(await collectionOf('users/alice/annotations/old2')).toBe('default');
    expect(await collectionOf('users/alice/annotations/sorted')).toBe('comfort');
    expect(await collectionOf('users/alice/annotations/mark')).toBeUndefined();
    expect(await collectionOf('users/bob/annotations/old')).toBe('default');
    expect(await collectionOf('users/carol/annotations/old')).toBe('default');

    const made = (await db.doc('users/alice/collections/default').get()).data();

    expect(made?.['name']).toBe('Bookmarks');
    expect(made?.['createdAt']).toBeDefined();
    expect((await db.doc('users/alice').get()).get('collectionCount')).toBe(1);
    // Bob's existing one keeps its name, and is not counted again.
    expect((await db.doc('users/bob/collections/default').get()).get('name')).toBe('Saved');
    expect((await db.doc('users/bob').get()).get('collectionCount')).toBe(1);
    // Running it again finds nothing left to do.
    expect(await addBookmarkCollections(db, true)).toEqual({found: 0, updated: 0, skipped: 0, collectionsCreated: 0});
  });
});
