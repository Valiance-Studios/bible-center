import type {ItemPlacement} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {PrintSource} from '@/components/boards/print/printContents';
import type {ItemContent, PlacedItem} from '@/firebase/boardItems';

import {QueryClient} from '@tanstack/react-query';
import {describe, expect, it, vi} from 'vite-plus/test';
import {loadContents, missingText, printedContents} from '@/components/boards/print/printContents';
import {fitPicture, inLayoutOrder, isSmallPrint} from '@/components/boards/print/printLayout';
import {SAMPLE_BOARDS} from '@/components/boards/sample/sampleBoards';
import {DEFAULT_TRANSLATION} from '@/bible/translations';

const TEXT: ItemContent = {kind: 'text', text: 'A note', color: 'yellow'};
const PHOTO = {kind: 'photo', bytes: 1, contentType: 'image/webp', alt: 'A photo'} as const;
const VERSE = {kind: 'verse', startVerse: '19023001', endVerse: '19023003'} as const;

function placed(id: string, [x, y, w, h]: [number, number, number, number], content = TEXT): PlacedItem {
  const placement: ItemPlacement = {x, y, w, h, z: 1};

  return {id, tags: [], ...content, ...placement} as PlacedItem;
}

const idsOf = (items: readonly {id: string}[]) => items.map(({id}) => id);

describe('the picture', () => {
  it('turns a wide board sideways, and keeps a tall one upright', () => {
    expect(fitPicture([placed('wide', [0, 0, 1920, 600])])).toMatchObject({isLandscape: true, scale: 0.5});
    expect(fitPicture([placed('tall', [0, 0, 600, 1820])])).toMatchObject({isLandscape: false, scale: 0.5});
  });

  it('puts the items in the middle of the page, wherever they are on the board', () => {
    const fit = fitPicture([placed('a', [-500, 200, 1000, 200]), placed('b', [420, 300, 1000, 200])]);

    expect(fit).toMatchObject({left: -500, top: 200, scale: 0.5, offsetX: 0, offsetY: 255});
  });

  it('never prints items larger than they are on the board', () => {
    expect(fitPicture([placed('small', [0, 0, 200, 100])]).scale).toBe(1);
  });

  it('finds the sample board’s print small, but not a page-sized board’s', () => {
    expect(isSmallPrint(fitPicture(SAMPLE_BOARDS.get('psalm-23')?.items.placed ?? []))).toBe(true);
    expect(isSmallPrint(fitPicture([placed('page', [0, 0, 1000, 700])]))).toBe(false);
  });
});

describe('the list’s order', () => {
  it('reads by rows where a gap runs across the board', () => {
    const items = [
      placed('3', [0, 300, 200, 100]),
      placed('2', [300, 20, 200, 200]),
      placed('1', [0, 0, 200, 100]),
      placed('4', [300, 310, 200, 100]),
    ];

    expect(idsOf(inLayoutOrder(items))).toEqual(['1', '2', '3', '4']);
  });

  it('reads by columns where the gaps only run down it', () => {
    const items = [
      placed('a1', [0, 0, 200, 300]),
      placed('b1', [300, 0, 200, 100]),
      placed('b2', [300, 120, 200, 400]),
      placed('a2', [0, 320, 200, 100]),
    ];

    expect(idsOf(inLayoutOrder(items))).toEqual(['a1', 'a2', 'b1', 'b2']);
  });

  it('goes from the top down among items that overlap', () => {
    const items = [placed('low', [0, 50, 200, 200]), placed('high', [100, 0, 200, 200])];

    expect(idsOf(inLayoutOrder(items))).toEqual(['high', 'low']);
  });

  it('keeps Psalm 23 in order on the sample board', () => {
    const verses = inLayoutOrder(SAMPLE_BOARDS.get('psalm-23')?.items.placed ?? []).flatMap((item) =>
      item.kind === 'verse' && item.startVerse.startsWith('19023') ? [item.startVerse] : [],
    );

    expect(verses).toEqual(['19023001', '19023004', '19023005']);
  });
});

describe('what is printed', () => {
  const carousel = placed('carousel', [0, 0, 300, 300], {kind: 'carousel', title: 'Several'});
  const source: PrintSource = {
    boardId: 'board',
    items: [carousel, placed('note', [400, 0, 200, 200]), placed('photo', [700, 0, 200, 200], PHOTO)],
    slots: [
      {id: 'second', tags: [], ...VERSE, carouselId: 'carousel', position: 1},
      {id: 'first', tags: [], ...PHOTO, carouselId: 'carousel', position: 0},
    ],
    carouselIndexes: {carousel: 1},
    translation: DEFAULT_TRANSLATION,
  };

  it('is a carousel’s open item in a picture, and all of them in a list or alone', () => {
    expect(idsOf(printedContents(source, {layout: 'picture'}))).toEqual(['second', 'note', 'photo']);
    expect(idsOf(printedContents(source, {layout: 'list'}))).toEqual(['first', 'second', 'note', 'photo']);
    expect(idsOf(printedContents(source, {item: carousel}))).toEqual(['first', 'second']);
  });

  it('is read first, once each, saying what could not be', async () => {
    const getChapter = vi.fn().mockResolvedValue({verses: []});
    const translation: TranslationProvider = {...DEFAULT_TRANSLATION, getChapter};
    const loadPhoto = vi.fn((_boardId: string, itemId: string) =>
      itemId === 'first' ? Promise.reject(new Error('Not found')) : Promise.resolve(new Blob()),
    );
    // Without its waits between tries.
    const queryClient = new QueryClient({defaultOptions: {queries: {retryDelay: 0}}});
    const contents = printedContents(source, {layout: 'list'});
    const load = () => loadContents(contents, {...source, translation}, queryClient, loadPhoto);

    expect(await load()).toEqual(['photo']);
    loadPhoto.mockResolvedValue(new Blob());
    expect(await load()).toEqual([]);
    expect(getChapter).toHaveBeenCalledTimes(1);
    expect(loadPhoto.mock.calls.filter(([, itemId]) => itemId === 'photo')).toHaveLength(1);
  });

  it('counts what is missing', () => {
    expect(missingText(['photo'])).toBe('1 photo could not be loaded.');
    expect(missingText(['verse', 'photo', 'verse'])).toBe('1 photo and 2 verses could not be loaded.');
  });
});
