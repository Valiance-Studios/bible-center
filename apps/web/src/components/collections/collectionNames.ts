import type {BookmarkCollection} from '@bible-center/core';

import {DEFAULT_COLLECTION_ID, DEFAULT_COLLECTION_NAME} from '@bible-center/core';

/**
 * A collection's name. The default one may not exist yet while bookmarks from before collections count as in it,
 * and a bookmark could outlive its collection if deleting it failed partway.
 */
export function collectionNameOf(collections: readonly BookmarkCollection[], id: string): string {
  return (
    collections.find((collection) => collection.id === id)?.name ??
    (id === DEFAULT_COLLECTION_ID ? DEFAULT_COLLECTION_NAME : 'a deleted collection')
  );
}

/** Names joined as in a sentence: "Bookmarks", "Bookmarks and Comfort", "Bookmarks, Comfort and Prayer list". */
export function joinNames(names: readonly string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** How many bookmarks, as in "3 bookmarks" or "1 bookmark". */
export function bookmarkCount(count: number): string {
  return count === 1 ? '1 bookmark' : `${count.toLocaleString('en-US')} bookmarks`;
}
