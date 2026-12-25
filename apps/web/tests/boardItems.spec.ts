import type {PlacedItem, SlotItem} from '@/firebase/boardItems';

import {describe, expect, it, vi} from 'vite-plus/test';
import {parseStoredItem} from '@/firebase/boardItems';

import {
  boardTags,
  itemLabel,
  itemSummary,
  newPhotoSize,
  searchItems,
  whatDeletingTakes,
} from '@/components/boards/itemWords';

import {previewBlocks} from '@/components/boards/previewBlocks';

vi.mock('@/firebase/firestore', () => ({db: {}}));
vi.mock('@/firebase/boards', () => ({boardsCollection: vi.fn(), itemsOf: vi.fn()}));
vi.mock('@/firebase/userRecord', () => ({readUserRecord: vi.fn(), userRecordRef: vi.fn()}));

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

const CAROUSEL: PlacedItem = {id: 'waters', kind: 'carousel', title: 'Quiet waters', tags: [], ...PLACED, y: 300};

const PHOTO: SlotItem = {
  id: 'lake',
  kind: 'photo',
  bytes: 1000,
  contentType: 'image/jpeg',
  alt: 'A calm lake at sunrise',
  caption: 'Still water at dawn',
  tags: ['water'],
  carouselId: 'waters',
  position: 1,
};

const VIDEO: SlotItem = {
  id: 'song',
  kind: 'video',
  provider: 'youtube',
  videoId: 'dQw4w9WgXcQ',
  tags: ['music'],
  carouselId: 'waters',
  position: 0,
};

const LINK: PlacedItem = {
  id: 'link',
  kind: 'boardLink',
  linkedBoardId: 'advent',
  tags: ['christmas'],
  ...PLACED,
  y: 600,
};

const TITLES = new Map([['advent', 'Advent with the kids']]);

describe('board items', () => {
  it('names an item by its first line or its reference', () => {
    expect(itemSummary(NOTE)).toBe('Where do I find rest?');
    expect(itemLabel(VERSE)).toBe('Verse: Psalm 23:1–3');
  });

  it('names a photo by its caption or description, a video by its caption or provider, a carousel by its title', () => {
    expect(itemSummary(PHOTO)).toBe('Still water at dawn');
    expect(itemSummary({...PHOTO, caption: undefined})).toBe('A calm lake at sunrise');
    expect(itemLabel(VIDEO)).toBe('Video: YouTube video');
    expect(itemLabel(CAROUSEL)).toBe('Carousel: Quiet waters');
  });

  it("names a board link by the linked board's title", () => {
    expect(itemLabel(LINK, TITLES)).toBe('Board link: Advent with the kids');
    expect(itemSummary(LINK)).toBe('another board');
  });

  it("finds a board link by its tags and the linked board's title", () => {
    expect(searchItems([LINK], [], 'kids', TITLES)).toEqual([{item: LINK}]);
    expect(searchItems([LINK], [], 'christmas')).toEqual([{item: LINK}]);
    expect(searchItems([LINK], [], 'kids')).toEqual([]);
  });

  it('finds items by tag, text and reference, ignoring case', () => {
    expect(searchItems([VERSE, NOTE], [], '  REST ')).toEqual([{item: VERSE}, {item: NOTE}]);
    expect(searchItems([VERSE, NOTE], [], 'pray')).toEqual([{item: NOTE}]);
    expect(searchItems([VERSE, NOTE], [], 'one place')).toEqual([{item: NOTE}]);
    expect(searchItems([VERSE, NOTE], [], 'psalm 23:1')).toEqual([{item: VERSE}]);
    expect(searchItems([VERSE, NOTE], [], 'manna')).toEqual([]);
    expect(searchItems([VERSE, NOTE], [], ' ')).toEqual([]);
  });

  it('finds carousels by title, and the items in them by tag and caption, at their place in the carousel', () => {
    const slots = [PHOTO, VIDEO];

    expect(searchItems([CAROUSEL], slots, 'quiet')).toEqual([{item: CAROUSEL}]);
    expect(searchItems([CAROUSEL], slots, 'dawn')).toEqual([{item: PHOTO, carousel: CAROUSEL, index: 1}]);
    expect(searchItems([CAROUSEL], slots, 'music')).toEqual([{item: VIDEO, carousel: CAROUSEL, index: 0}]);
    // A photo's description is for people who cannot see it, not for search.
    expect(searchItems([CAROUSEL], slots, 'sunrise')).toEqual([]);
  });

  it("lists the board's tags once each, with those in carousels", () => {
    expect(boardTags([VERSE, NOTE], [PHOTO])).toEqual(['shepherd', 'rest', 'prayer', 'water']);
  });

  it('says what deleting takes with it', () => {
    expect(whatDeletingTakes(NOTE, [])).toBe('Where do I find rest? is removed from the board.');
    expect(whatDeletingTakes(CAROUSEL, [PHOTO, VIDEO])).toBe(
      'This deletes Quiet waters and the 2 items in it, with its photo.',
    );
    expect(whatDeletingTakes(CAROUSEL, [VIDEO])).toBe('This deletes Quiet waters and the item in it.');
    expect(whatDeletingTakes(LINK, [])).toBe('The link is removed from this board. The board it opens is not deleted.');
  });

  it('starts a photo as tall as its shape, within reason, with room for its caption', () => {
    expect(newPhotoSize({width: 400, height: 300}, false)).toEqual({w: 320, h: 240});
    expect(newPhotoSize({width: 400, height: 300}, true)).toEqual({w: 320, h: 280});
    expect(newPhotoSize({width: 100, height: 1000}, false)).toEqual({w: 320, h: 480});
  });

  it('reads every kind, on the board or in a carousel, and leaves out what it cannot show', () => {
    expect(parseStoredItem('note', {kind: 'text', text: 'Rest', color: 'green', tags: ['a'], ...PLACED})).toEqual({
      id: 'note',
      kind: 'text',
      text: 'Rest',
      color: 'green',
      tags: ['a'],
      ...PLACED,
    });
    expect(parseStoredItem('psalm', {kind: 'verse', startVerse: '19023001', endVerse: '19023001', ...PLACED})).toEqual({
      id: 'psalm',
      kind: 'verse',
      startVerse: '19023001',
      endVerse: '19023001',
      tags: [],
      ...PLACED,
    });
    expect(
      parseStoredItem('song', {
        kind: 'video',
        provider: 'youtube',
        videoId: 'dQw4w9WgXcQ',
        tags: ['music'],
        carouselId: 'waters',
        position: 0,
      }),
    ).toEqual(VIDEO);
    expect(parseStoredItem('lake', {...PHOTO, id: undefined})).toEqual(PHOTO);
    expect(parseStoredItem('bad', {kind: 'video', provider: 'vimeo', videoId: '../x', tags: [], ...PLACED})).toBeNull();
    expect(
      parseStoredItem('nested', {kind: 'carousel', title: 'x', tags: [], carouselId: 'c', position: 1}),
    ).toBeNull();
    expect(parseStoredItem('link', {...LINK, id: undefined})).toEqual(LINK);
    expect(
      parseStoredItem('inside', {kind: 'boardLink', linkedBoardId: 'advent', tags: [], carouselId: 'c', position: 1}),
    ).toBeNull();
    expect(parseStoredItem('nowhere', {kind: 'text', text: 'Rest', color: 'green', tags: []})).toBeNull();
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
    expect(previewBlocks([CAROUSEL, LINK]).map(({look}) => look)).toEqual(['paper', 'paper']);
    // 720 by 220 board pixels: the width fills the preview inside its margins.
    const [first, last] = blocks;

    expect(first?.left).toBe(6);
    expect((last?.left ?? 0) + (last?.width ?? 0)).toBeCloseTo(94, 0);
    expect(first?.top).toBeGreaterThan(6);
  });
});
