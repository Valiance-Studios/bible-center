import type {Bookmark} from '../src/annotations';

import {collectionsHolding, isCollectionName, normalizeCollectionName, planBookmarkSave} from '../src/collections';

import {describe, expect, it} from 'vite-plus/test';

/** A bookmark on Psalm 23, verses `start` to `end`, in a collection. */
function bookmark(id: string, start: number, end: number, collectionId = 'default'): Bookmark {
  return {
    id,
    type: 'bookmark',
    chapterId: '19023',
    startVerse: `19023${String(start).padStart(3, '0')}`,
    endVerse: `19023${String(end).padStart(3, '0')}`,
    collectionId,
  };
}

describe('collection names', () => {
  it('trims and collapses spaces', () => {
    expect(normalizeCollectionName('  Shepherd   psalms ')).toBe('Shepherd psalms');
  });

  it('accepts 1 to 50 characters', () => {
    expect(isCollectionName('')).toBe(false);
    expect(isCollectionName('x'.repeat(50))).toBe(true);
    expect(isCollectionName('x'.repeat(51))).toBe(false);
  });
});

describe('collectionsHolding', () => {
  it('lists each collection with a bookmark overlapping the selection once', () => {
    const bookmarks = [
      bookmark('a', 3, 3, 'comfort'),
      bookmark('b', 1, 4, 'comfort'),
      bookmark('c', 2, 3),
      bookmark('d', 5, 6, 'prayer'),
    ];

    expect(collectionsHolding(bookmarks, {start: 3, end: 3})).toEqual(['comfort', 'default']);
    expect(collectionsHolding(bookmarks, {start: 7, end: 8})).toEqual([]);
  });
});

describe('planBookmarkSave', () => {
  const bookmarks = [bookmark('a', 3, 3, 'default'), bookmark('b', 2, 4, 'comfort'), bookmark('c', 3, 3, 'comfort')];

  it('adds the selection to each newly checked collection, and leaves those still checked alone', () => {
    expect(planBookmarkSave(bookmarks, {start: 3, end: 3}, ['default', 'comfort', 'prayer'])).toEqual({
      addTo: ['prayer'],
      removes: [],
    });
  });

  it('removes every overlapping bookmark in an unchecked collection, even one reaching past the selection', () => {
    expect(planBookmarkSave(bookmarks, {start: 3, end: 3}, ['default'])).toEqual({addTo: [], removes: ['b', 'c']});
  });

  it('removes them all when nothing is checked', () => {
    expect(planBookmarkSave(bookmarks, {start: 3, end: 3}, [])).toEqual({addTo: [], removes: ['a', 'b', 'c']});
  });

  it('only adds for a selection with no bookmarks', () => {
    expect(planBookmarkSave(bookmarks, {start: 6, end: 6}, ['comfort'])).toEqual({addTo: ['comfort'], removes: []});
  });
});
