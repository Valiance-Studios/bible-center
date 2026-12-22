import type {Size} from './canvasView';
import type {ItemContent, PlacedItem} from '@/firebase/boardItems';

import {formatReference, referenceOf} from '@bible-center/core';

type ItemKind = ItemContent['kind'];

/** Each kind's name, as the board and its search results label items. */
export const ITEM_KIND_NAMES: Record<ItemKind, string> = {text: 'Text', verse: 'Verse'};

/** How large a new item of each kind starts. */
export const NEW_ITEM_SIZES: Record<ItemKind, Size> = {text: {w: 260, h: 170}, verse: {w: 320, h: 220}};

/** A verse item's reference, such as "Psalm 23:1–3". */
export function verseItemReference(item: {startVerse: string; endVerse: string}): string {
  const reference = referenceOf(item);

  return reference ? formatReference(reference) : '';
}

/** A short way to name an item: a verse's reference, or a note's first line. */
export function itemSummary(item: ItemContent): string {
  return item.kind === 'verse' ? verseItemReference(item) : (item.text.split('\n')[0] ?? '');
}

/** How an item is named to assistive technology, such as "Verse: Psalm 23:1–3". */
export function itemLabel(item: ItemContent): string {
  return `${ITEM_KIND_NAMES[item.kind]}: ${itemSummary(item)}`;
}

/** What search looks at besides tags: a note's text and a verse's reference. */
function searchText(item: ItemContent): string {
  return (item.kind === 'verse' ? verseItemReference(item) : item.text).toLowerCase();
}

/** The search as it is matched: trimmed and lowercase. */
export function searchTerm(query: string): string {
  return query.trim().toLowerCase();
}

/** The items whose tags, text or reference hold the search term, in board order. */
export function searchItems(items: readonly PlacedItem[], query: string): PlacedItem[] {
  const term = searchTerm(query);

  if (!term) {
    return [];
  }

  return items.filter((item) => item.tags.some((tag) => tag.includes(term)) || searchText(item).includes(term));
}

/** Every tag on the board, once each, in the order they first appear, to suggest for another item. */
export function boardTags(items: readonly PlacedItem[]): string[] {
  return [...new Set(items.flatMap(({tags}) => tags))];
}
