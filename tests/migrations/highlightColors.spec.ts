import {describe, expect, it} from 'vite-plus/test';
import {db} from '../../apps/functions/src/firebase.ts';
import {addHighlightColors} from '../../scripts/highlight-colors-migration.ts';
import {useCleanEmulators} from '../functions/support.ts';

useCleanEmulators();

const VERSES = {chapterId: '19023', startVerse: '19023001', endVerse: '19023001'};

async function seed(): Promise<void> {
  await db.doc('users/alice').set({annotationCount: 3});
  await db.doc('users/alice/annotations/old').set({type: 'highlight', ...VERSES});
  await db.doc('users/alice/annotations/green').set({type: 'highlight', color: 'green', ...VERSES});
  await db.doc('users/alice/annotations/mark').set({type: 'bookmark', ...VERSES});
  // An account whose own record was never written still has its annotations found.
  await db.doc('users/bob/annotations/old').set({type: 'highlight', ...VERSES});
}

async function colorOf(path: string): Promise<unknown> {
  return (await db.doc(path).get()).get('color');
}

describe('addHighlightColors', () => {
  it('only counts on a dry run', async () => {
    await seed();

    expect(await addHighlightColors(db, false)).toEqual({found: 2, updated: 0, skipped: 0});
    expect(await colorOf('users/alice/annotations/old')).toBeUndefined();
  });

  it('makes highlights with no color yellow, and leaves everything else', async () => {
    await seed();

    expect(await addHighlightColors(db, true)).toEqual({found: 2, updated: 2, skipped: 0});
    expect(await colorOf('users/alice/annotations/old')).toBe('yellow');
    expect(await colorOf('users/bob/annotations/old')).toBe('yellow');
    expect(await colorOf('users/alice/annotations/green')).toBe('green');
    expect(await colorOf('users/alice/annotations/mark')).toBeUndefined();
    // Running it again finds nothing left to do.
    expect(await addHighlightColors(db, true)).toEqual({found: 0, updated: 0, skipped: 0});
  });
});
