import type {Annotation, HighlightColor} from '../src/annotations';

import {
  chapterIdOf,
  highlightColorOf,
  isHighlightColor,
  paintHighlights,
  selectionHighlightColor,
  selectVerse,
  spanContains,
  spanOf,
  spansOverlap,
  verseIdIn,
} from '../src/annotations';

import {describe, expect, it} from 'vite-plus/test';
import {parseChapterRef} from '../src/bibleBooks';

const JOHN_3 = parseChapterRef('john', '3')!;

describe('verse and chapter ids', () => {
  it('uses the canonical bbcccvvv format', () => {
    expect(verseIdIn(JOHN_3, 16)).toBe('43003016');
    expect(chapterIdOf(JOHN_3)).toBe('43003');
  });

  it('reads a span back from verse ids', () => {
    expect(spanOf({startVerse: '43003016', endVerse: '43003018'})).toEqual({start: 16, end: 18});
  });
});

describe('spans', () => {
  it('contains its own ends and what is between them', () => {
    expect(spanContains({start: 2, end: 4}, 2)).toBe(true);
    expect(spanContains({start: 2, end: 4}, 4)).toBe(true);
    expect(spanContains({start: 2, end: 4}, 5)).toBe(false);
  });

  it('overlaps when any verse is shared', () => {
    expect(spansOverlap({start: 1, end: 3}, {start: 3, end: 5})).toBe(true);
    expect(spansOverlap({start: 2, end: 3}, {start: 1, end: 9})).toBe(true);
    expect(spansOverlap({start: 1, end: 2}, {start: 3, end: 4})).toBe(false);
  });
});

describe('selectVerse', () => {
  it('selects the first verse tapped', () => {
    expect(selectVerse(null, 5)).toEqual({start: 5, end: 5});
  });

  it('clears when the same verse is tapped again', () => {
    expect(selectVerse({start: 5, end: 5}, 5)).toBeNull();
  });

  it('makes a range in either direction', () => {
    expect(selectVerse({start: 5, end: 5}, 8)).toEqual({start: 5, end: 8});
    expect(selectVerse({start: 5, end: 5}, 2)).toEqual({start: 2, end: 5});
  });

  it('starts over when tapping after a range', () => {
    expect(selectVerse({start: 5, end: 8}, 6)).toEqual({start: 6, end: 6});
  });
});

function highlight(id: string, start: number, end: number, color?: HighlightColor): Annotation {
  return {
    id,
    type: 'highlight',
    chapterId: '19023',
    startVerse: `19023${String(start).padStart(3, '0')}`,
    endVerse: `19023${String(end).padStart(3, '0')}`,
    ...(color ? {color} : {}),
  };
}

describe('highlight colors', () => {
  it('reads a highlight saved before colors as yellow', () => {
    expect(highlightColorOf(highlight('a', 1, 1))).toBe('yellow');
    expect(highlightColorOf(highlight('a', 1, 1, 'blue'))).toBe('blue');
  });

  it('knows the five colors', () => {
    expect(isHighlightColor('purple')).toBe(true);
    expect(isHighlightColor('red')).toBe(false);
    expect(isHighlightColor(undefined)).toBe(false);
  });

  it('finds the color every selected verse shares, if any', () => {
    const highlights = [highlight('a', 1, 3), highlight('b', 4, 4, 'yellow'), highlight('c', 5, 5, 'green')];

    expect(selectionHighlightColor(highlights, {start: 2, end: 4})).toBe('yellow');
    expect(selectionHighlightColor(highlights, {start: 4, end: 5})).toBeNull();
    // A verse with no highlight means the selection is only partly highlighted.
    expect(selectionHighlightColor(highlights, {start: 3, end: 6})).toBeNull();
    expect(selectionHighlightColor([], {start: 1, end: 1})).toBeNull();
  });
});

describe('painting highlights', () => {
  it('adds one where there is none', () => {
    expect(paintHighlights([], {start: 2, end: 4}, 'green')).toEqual({
      updates: [],
      creates: [{start: 2, end: 4, color: 'green'}],
      removes: [],
    });
  });

  it('removes one cleared entirely', () => {
    expect(paintHighlights([highlight('a', 2, 4, 'green')], {start: 1, end: 5}, null)).toEqual({
      updates: [],
      creates: [],
      removes: ['a'],
    });
  });

  it('trims one cleared at an end', () => {
    expect(paintHighlights([highlight('a', 1, 3, 'green')], {start: 3, end: 3}, null)).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 2, color: 'green'}}],
      creates: [],
      removes: [],
    });
  });

  it('splits one cleared in the middle, keeping the verses either side', () => {
    expect(paintHighlights([highlight('a', 1, 3, 'green')], {start: 2, end: 2}, null)).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 1, color: 'green'}}],
      creates: [{start: 3, end: 3, color: 'green'}],
      removes: [],
    });
  });

  it('recolors only the selected verses', () => {
    expect(paintHighlights([highlight('a', 1, 3, 'yellow')], {start: 3, end: 3}, 'blue')).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 2, color: 'yellow'}}],
      creates: [{start: 3, end: 3, color: 'blue'}],
      removes: [],
    });
  });

  it('recolors a whole highlight in place', () => {
    expect(paintHighlights([highlight('a', 1, 3)], {start: 1, end: 3}, 'purple')).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 3, color: 'purple'}}],
      creates: [],
      removes: [],
    });
  });

  it('extends a highlight over the rest of the selection', () => {
    expect(paintHighlights([highlight('a', 1, 2, 'green')], {start: 2, end: 4}, 'green')).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 4, color: 'green'}}],
      creates: [],
      removes: [],
    });
  });

  it('joins pieces back into one when a gap is painted their color', () => {
    const highlights = [highlight('a', 1, 1, 'green'), highlight('b', 2, 2, 'blue'), highlight('c', 3, 3, 'green')];

    expect(paintHighlights(highlights, {start: 2, end: 2}, 'green')).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 3, color: 'green'}}],
      creates: [],
      removes: ['b', 'c'],
    });
  });

  it('leaves a highlight beside the selection alone when its color differs', () => {
    expect(paintHighlights([highlight('a', 1, 1, 'green')], {start: 2, end: 2}, 'blue')).toEqual({
      updates: [],
      creates: [{start: 2, end: 2, color: 'blue'}],
      removes: [],
    });
  });

  it('gives an old highlight its color when it changes', () => {
    expect(paintHighlights([highlight('a', 1, 3)], {start: 3, end: 3}, null)).toEqual({
      updates: [{id: 'a', piece: {start: 1, end: 2, color: 'yellow'}}],
      creates: [],
      removes: [],
    });
  });
});
