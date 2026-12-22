import type {BoardItemKind} from '@bible-center/core';
import type {Size} from './canvasView';
import type {ItemContent, PlacedItem, SlotItem} from '@/firebase/boardItems';

import {formatReference, referenceOf} from '@bible-center/core';
import {VIDEO_PROVIDER_NAMES} from './videoLinks';

/** The titles of the owner's boards by id, for naming and searching board links. */
export type BoardTitles = ReadonlyMap<string, string>;

const NO_TITLES: BoardTitles = new Map();

/** Each kind's name, as the board and its search results label items. */
export const ITEM_KIND_NAMES: Record<BoardItemKind, string> = {
  photo: 'Photo',
  video: 'Video',
  text: 'Text',
  verse: 'Verse',
  carousel: 'Carousel',
  boardLink: 'Board link',
};

/** How large a new item of each kind starts. A photo's height follows its shape (see `newPhotoSize`). */
export const NEW_ITEM_SIZES: Record<BoardItemKind, Size> = {
  photo: {w: 320, h: 260},
  video: {w: 380, h: 280},
  text: {w: 260, h: 170},
  verse: {w: 320, h: 220},
  carousel: {w: 380, h: 360},
  boardLink: {w: 300, h: 250},
};

/** Room under a photo for its caption. */
const CAPTION_HEIGHT = 40;

/** A new photo's size: the usual width, and as tall as its shape asks, within reason. */
export function newPhotoSize(photo: {width: number; height: number}, hasCaption: boolean): Size {
  const {w} = NEW_ITEM_SIZES.photo;
  const pictureHeight = Math.min(480, Math.max(160, Math.round((w * photo.height) / photo.width)));

  return {w, h: pictureHeight + (hasCaption ? CAPTION_HEIGHT : 0)};
}

/** A carousel's items in their order. */
export function childrenIn(slots: readonly SlotItem[], carouselId: string): SlotItem[] {
  return slots.filter((slot) => slot.carouselId === carouselId).sort((a, b) => a.position - b.position);
}

/** A verse item's reference, such as "Psalm 23:1–3". */
export function verseItemReference(item: {startVerse: string; endVerse: string}): string {
  const reference = referenceOf(item);

  return reference ? formatReference(reference) : '';
}

/**
 * A short way to name an item: a verse's reference, a note's first line, a carousel's title, a linked board's title,
 * or a photo's or video's caption, else a photo's description or the video's provider.
 */
export function itemSummary(item: ItemContent, titles: BoardTitles = NO_TITLES): string {
  switch (item.kind) {
    case 'verse':
      return verseItemReference(item);
    case 'text':
      return item.text.split('\n')[0] ?? '';
    case 'carousel':
      return item.title;
    case 'boardLink':
      return titles.get(item.linkedBoardId) ?? 'another board';
    case 'photo':
      return item.caption || item.alt;
    case 'video':
      return item.caption || `${VIDEO_PROVIDER_NAMES[item.provider]} video`;
  }
}

/** How an item is named to assistive technology, such as "Verse: Psalm 23:1–3". */
export function itemLabel(item: ItemContent, titles: BoardTitles = NO_TITLES): string {
  return `${ITEM_KIND_NAMES[item.kind]}: ${itemSummary(item, titles)}`;
}

/** What search looks at besides tags: text, captions, verse references, carousel titles and linked boards' titles. */
function searchText(item: ItemContent, titles: BoardTitles): string {
  switch (item.kind) {
    case 'verse':
      return verseItemReference(item).toLowerCase();
    case 'text':
      return item.text.toLowerCase();
    case 'carousel':
      return item.title.toLowerCase();
    case 'boardLink':
      return (titles.get(item.linkedBoardId) ?? '').toLowerCase();
    case 'photo':
    case 'video':
      return (item.caption ?? '').toLowerCase();
  }
}

function matches(item: ItemContent & {tags: string[]}, term: string, titles: BoardTitles): boolean {
  return item.tags.some((tag) => tag.includes(term)) || searchText(item, titles).includes(term);
}

/** The search as it is matched: trimmed and lowercase. */
export function searchTerm(query: string): string {
  return query.trim().toLowerCase();
}

/** An item search found: on the board, or at `index` in a carousel on it. */
export type SearchResult =
  | {item: PlacedItem; carousel?: undefined}
  | {item: SlotItem; carousel: PlacedItem; index: number};

/** The items whose tags, text, caption, reference or title hold the search term, in board order. */
export function searchItems(
  items: readonly PlacedItem[],
  slots: readonly SlotItem[],
  query: string,
  titles: BoardTitles = NO_TITLES,
): SearchResult[] {
  const term = searchTerm(query);

  if (!term) {
    return [];
  }

  return items.flatMap((item): SearchResult[] => {
    const own: SearchResult[] = matches(item, term, titles) ? [{item}] : [];

    if (item.kind !== 'carousel') {
      return own;
    }

    return [
      ...own,
      ...childrenIn(slots, item.id).flatMap((child, index) =>
        matches(child, term, titles) ? [{item: child, carousel: item, index}] : [],
      ),
    ];
  });
}

/** Every tag on the board, once each, in the order they first appear, to suggest for another item. */
export function boardTags(items: readonly PlacedItem[], slots: readonly SlotItem[] = []): string[] {
  return [...new Set([...items, ...slots].flatMap(({tags}) => tags))];
}

/** What goes when an item is deleted, as the question before says it. */
export function whatDeletingTakes(item: PlacedItem, carouselItems: readonly SlotItem[]): string {
  if (item.kind === 'photo') {
    return 'The photo is removed from the board and deleted.';
  }

  if (item.kind === 'boardLink') {
    return 'The link is removed from this board. The board it opens is not deleted.';
  }

  if (item.kind !== 'carousel') {
    return `${itemSummary(item)} is removed from the board.`;
  }

  const photos = carouselItems.filter(({kind}) => kind === 'photo').length;
  const count = carouselItems.length;
  const withPhotos = photos === 0 ? '' : photos === 1 ? ', with its photo' : `, with its ${photos} photos`;

  return `This deletes ${item.title} and the ${count === 1 ? 'item' : `${count} items`} in it${withPhotos}.`;
}
