import type {PlacedItem} from '@/firebase/boardItems';

import {describe, expect, it, vi} from 'vite-plus/test';
import {parsePlacedItem} from '@/firebase/boardItems';
import {boardTags, itemLabel, itemSummary, searchItems} from '@/components/boards/itemWords';
import {previewBlocks} from '@/components/boards/previewBlocks';

vi.mock('@/firebase', () => ({db: {}}));
vi.mock('@/firebase/boards', () => ({boardsCollection: vi.fn(), itemsOf: vi.fn()}));

const PLACED = {x: 0, y: 0, w: 320, h: 220, z: 1};

const NOTE: PlacedItem = {
  id: 'note',
  kind: 'text',
  text: 'Where do I find rest?\nWrite down one place.',
  color: 'blue',
  tags: ['rest', 'prayer'],
  ...PLACED,
  x: 400,
};

const VERSE: PlacedItem = {
  id: 'psalm',
  kind: 'verse',
  startVerse: '19023001',
  endVerse: '19023003',
  tags: ['shepherd', 'rest'],
  ...PLACED,
};

describe('board items', () => {
  it('names an item by its first line or its reference', () => {
    expect(itemSummary(NOTE)).toBe('Where do I find rest?');
    expect(itemLabel(VERSE)).toBe('Verse: Psalm 23:1–3');
  });

  it('finds items by tag, text and reference, ignoring case', () => {
    expect(searchItems([VERSE, NOTE], '  REST ')).toEqual([VERSE, NOTE]);
    expect(searchItems([VERSE, NOTE], 'pray')).toEqual([NOTE]);
    expect(searchItems([VERSE, NOTE], 'one place')).toEqual([NOTE]);
    expect(searchItems([VERSE, NOTE], 'psalm 23:1')).toEqual([VERSE]);
    expect(searchItems([VERSE, NOTE], 'manna')).toEqual([]);
    expect(searchItems([VERSE, NOTE], ' ')).toEqual([]);
  });

  it("lists the board's tags once each", () => {
    expect(boardTags([VERSE, NOTE])).toEqual(['shepherd', 'rest', 'prayer']);
  });

  it('reads text and verses on the board, and leaves out what it cannot show yet', () => {
    expect(parsePlacedItem('note', {kind: 'text', text: 'Rest', color: 'green', tags: ['a'], ...PLACED})).toEqual({
      id: 'note',
      kind: 'text',
      text: 'Rest',
      color: 'green',
      tags: ['a'],
      ...PLACED,
    });
    expect(parsePlacedItem('psalm', {kind: 'verse', startVerse: '19023001', endVerse: '19023001', ...PLACED})).toEqual({
      id: 'psalm',
      kind: 'verse',
      startVerse: '19023001',
      endVerse: '19023001',
      tags: [],
      ...PLACED,
    });
    expect(parsePlacedItem('video', {kind: 'video', provider: 'vimeo', videoId: '1', tags: [], ...PLACED})).toBeNull();
    expect(
      parsePlacedItem('inside', {kind: 'text', text: 'Rest', color: 'green', tags: [], carouselId: 'c', position: 1}),
    ).toBeNull();
  });
});

describe('board previews', () => {
  it('draws nothing for an empty board', () => {
    expect(previewBlocks([])).toEqual([]);
  });

  it('fits the items into the preview, keeping their places and shapes, lowest first', () => {
    const blocks = previewBlocks([{...NOTE, z: 2}, VERSE]);

    expect(blocks.map(({id, look}) => [id, look])).toEqual([
      ['psalm', 'paper'],
      ['note', 'blue'],
    ]);
    // 720 by 220 board pixels: the width fills the preview inside its margins.
    const [first, last] = blocks;

    expect(first?.left).toBe(6);
    expect((last?.left ?? 0) + (last?.width ?? 0)).toBeCloseTo(94, 0);
    expect(first?.top).toBeGreaterThan(6);
  });
});
