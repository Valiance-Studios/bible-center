import type {PlacedItem} from '@/firebase/boardItems';

import {describe, expect, it} from 'vite-plus/test';

import {
  BOARD_ITEM_KINDS,
  BOARD_LIMITS,
  BOARD_TEXT_LIMITS,
  isBoardTitle,
  normalizeTag,
  VIDEO_ID_PATTERNS,
} from '@bible-center/core';

import {MIN_ITEM_SIZE} from '@/components/boards/canvasView';
import {searchItems, verseItemReference} from '@/components/boards/itemWords';
import {inReadingOrder, keyPlacement, topOf, withPlacement} from '@/components/boards/placedItems';
import {SAMPLE_BOARD, SAMPLE_BOARDS} from '@/components/boards/sample/sampleBoards';

const BOARDS = [...SAMPLE_BOARDS.values()].map((board) => ({
  ...board,
  all: [...board.items.placed, ...board.items.slots],
}));

function overlap(a: PlacedItem, b: PlacedItem): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('the sample boards', () => {
  it('show every kind of item on the one listed', () => {
    expect(new Set(SAMPLE_BOARD.items.placed.map(({kind}) => kind))).toEqual(new Set(BOARD_ITEM_KINDS));
    expect(SAMPLE_BOARD.itemCount).toBe(20);
  });

  // They should show only what someone could make themselves.
  it.each(BOARDS)('$title keeps to what a board allows', ({title, all, items}) => {
    expect(isBoardTitle(title)).toBe(true);
    expect(new Set(all.map(({id}) => id)).size).toBe(all.length);

    for (const item of all) {
      expect(item.tags.length).toBeLessThanOrEqual(BOARD_LIMITS.tagsPerItem);
      expect(item.tags.map(normalizeTag)).toEqual(item.tags);

      if (item.kind === 'text') {
        expect(item.text.length).toBeLessThanOrEqual(BOARD_TEXT_LIMITS.text);
      } else if (item.kind === 'photo') {
        expect(item.alt.length).toBeLessThanOrEqual(BOARD_TEXT_LIMITS.alt);
        expect(item.caption?.length).toBeLessThanOrEqual(BOARD_TEXT_LIMITS.caption);
      } else if (item.kind === 'video') {
        expect(item.videoId).toMatch(VIDEO_ID_PATTERNS[item.provider]);
      } else if (item.kind === 'verse') {
        expect(verseItemReference(item)).not.toBe('');
      }
    }

    for (const {w, h} of items.placed) {
      expect(w).toBeGreaterThanOrEqual(MIN_ITEM_SIZE.w);
      expect(h).toBeGreaterThanOrEqual(MIN_ITEM_SIZE.h);
    }
  });

  it.each(BOARDS)('$title has a file for each photo, and links that open', ({all, photos}) => {
    expect([...photos.keys()].sort()).toEqual(
      all
        .filter(({kind}) => kind === 'photo')
        .map(({id}) => id)
        .sort(),
    );

    for (const item of all) {
      if (item.kind === 'boardLink') {
        expect(SAMPLE_BOARDS.has(item.linkedBoardId)).toBe(true);
      }
    }
  });

  it.each(BOARDS)('$title starts with nothing overlapping', ({items: {placed}}) => {
    const overlapping = placed.flatMap((a, index) =>
      placed.slice(index + 1).flatMap((b) => (overlap(a, b) ? `${a.id} and ${b.id}` : [])),
    );

    expect(overlapping).toEqual([]);
  });

  it('finds what its tip says to search for', () => {
    for (const term of ['rest', 'water', 'david']) {
      expect(searchItems(SAMPLE_BOARD.items.placed, SAMPLE_BOARD.items.slots, term)).not.toEqual([]);
    }
  });
});

describe('placing items', () => {
  const items = [
    {id: 'low', x: 0, y: 300, w: 200, h: 200, z: 4},
    {id: 'right', x: 400, y: 0, w: 200, h: 200, z: 1},
    {id: 'left', x: 0, y: 0, w: 200, h: 200, z: 2},
  ].map((box): PlacedItem => ({...box, kind: 'text', text: box.id, color: 'yellow', tags: []}));

  it('reads top to bottom, then left to right', () => {
    expect(inReadingOrder(items).map(({id}) => id)).toEqual(['left', 'right', 'low']);
  });

  it('changes only the item named, from where it is now', () => {
    const moved = withPlacement(items, 'left', ({x}) => ({x: x + 16}));

    expect(moved.map(({x}) => x)).toEqual([0, 400, 16]);
    expect(withPlacement(moved, 'left', {z: topOf(moved) + 1})[2]).toMatchObject({x: 16, z: 5});
  });

  it('moves or resizes with a key, within the smallest size', () => {
    const [low] = items;

    expect(low && keyPlacement(low, {move: {dx: 16, dy: 0}})).toEqual({x: 16, y: 300});
    expect(low && keyPlacement(low, {resize: {dw: -40, dh: 16}})).toEqual({w: 180, h: 216});
  });
});
