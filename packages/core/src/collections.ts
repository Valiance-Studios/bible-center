import type {Annotation, VerseSpan} from './annotations.ts';

import {spanOf, spansOverlap} from './annotations.ts';

/**
 * The collection a user's first bookmark goes into, created when needed, with a fixed id so it is created only once.
 * It can be renamed and deleted like any other. Keep in sync with `firestore.rules`.
 */
export const DEFAULT_COLLECTION_ID = 'default';

export const DEFAULT_COLLECTION_NAME = 'Bookmarks';

/** Keep in sync with `isCollectionName` in `firestore.rules`. */
export const COLLECTION_NAME_MAX_LENGTH = 50;

/** A named group of bookmarks, `users/{uid}/collections/{id}`. A verse can be in several. */
export interface BookmarkCollection {
  id: string;
  name: string;
}

/** A name as it is saved: trimmed, with runs of spaces made one. */
export function normalizeCollectionName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Whether a normalized name can be saved. */
export function isCollectionName(name: string): boolean {
  return name.length > 0 && name.length <= COLLECTION_NAME_MAX_LENGTH;
}

/** The collection a bookmark is in. Bookmarks saved before collections have none, and count as in the default one. */
export function collectionIdOf({collectionId}: Pick<Annotation, 'collectionId'>): string {
  return collectionId ?? DEFAULT_COLLECTION_ID;
}

/**
 * Whether the bookmark popover should offer the default collection before it exists: when the user has no collections,
 * so their next bookmark creates it, or when bookmarks from before collections count as in it.
 */
export function needsDefaultCollection(
  collections: readonly BookmarkCollection[],
  bookmarks: readonly Annotation[],
): boolean {
  return (
    !collections.some(({id}) => id === DEFAULT_COLLECTION_ID) &&
    (collections.length === 0 || bookmarks.some((bookmark) => collectionIdOf(bookmark) === DEFAULT_COLLECTION_ID))
  );
}

/** The collections with a bookmark overlapping a selection, which the bookmark popover starts with checked. */
export function collectionsHolding(bookmarks: readonly Annotation[], span: VerseSpan): string[] {
  const ids = bookmarks
    .filter((bookmark) => spansOverlap(spanOf(bookmark), span))
    .map((bookmark) => collectionIdOf(bookmark));

  return [...new Set(ids)];
}

/** What saving the bookmark popover changes. */
export interface BookmarkSavePlan {
  /** Collections the selection is added to: those newly checked. */
  addTo: string[];
  /** Bookmarks removed: each one overlapping the selection in a collection that was unchecked. */
  removes: string[];
}

/**
 * Turns the popover's checked collections into writes. A newly checked collection gets the selection, an unchecked
 * one loses its bookmarks overlapping it, and one left checked is not touched.
 */
export function planBookmarkSave(
  bookmarks: readonly Annotation[],
  span: VerseSpan,
  checked: readonly string[],
): BookmarkSavePlan {
  const holding = collectionsHolding(bookmarks, span);

  return {
    addTo: checked.filter((id) => !holding.includes(id)),
    removes: bookmarks
      .filter((bookmark) => spansOverlap(spanOf(bookmark), span) && !checked.includes(collectionIdOf(bookmark)))
      .map(({id}) => id),
  };
}

/** What the app asks the `deleteCollection` function to do. `apps/functions` imports only these types. */
export interface DeleteCollectionRequest {
  collectionId: string;
}

/** How many bookmarks `deleteCollection` deleted along with the collection. */
export interface DeleteCollectionResult {
  deletedBookmarks: number;
}
