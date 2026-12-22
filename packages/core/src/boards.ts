import type {HighlightColor} from './annotations.ts';

import {normalizeCollectionName} from './collections.ts';

/**
 * The limits on boards, beside the number of boards in `WRITE_LIMITS`. Keep in sync with `firestore.rules` and
 * `storage.rules`.
 */
export const BOARD_LIMITS = {
  /** Items on one board, counting each item in a carousel and the carousel itself. */
  items: 500,
  /** The photos one account keeps, across all its boards. */
  photoBytes: 1024 * 1024 * 1024,
  /** One photo, after the app makes it smaller. */
  photoFileBytes: 10 * 1024 * 1024,
  tagsPerItem: 10,
} as const;

/** Keep the lengths in sync with `isBoardItem` and `isBoardTitle` in `firestore.rules`. */
export const BOARD_TEXT_LIMITS = {
  title: 80,
  tag: 30,
  text: 2000,
  caption: 200,
  alt: 250,
  carouselTitle: 80,
} as const;

export const BOARD_ITEM_KINDS = ['photo', 'video', 'text', 'verse', 'carousel', 'boardLink'] as const;

export type BoardItemKind = (typeof BOARD_ITEM_KINDS)[number];

/** The photo formats the app uploads. Keep in sync with `isBoardItem` in `firestore.rules`. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type PhotoType = (typeof PHOTO_TYPES)[number];

/** Keep in sync with `isVideo` in `firestore.rules`. */
export const VIDEO_PROVIDERS = ['youtube', 'vimeo', 'facebook'] as const;

export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

/** A video's id at each provider, as the item keeps it. Keep in sync with `isVideo` in `firestore.rules`. */
export const VIDEO_ID_PATTERNS: Record<VideoProvider, RegExp> = {
  youtube: /^[A-Za-z0-9_-]{11}$/,
  vimeo: /^[0-9]{1,12}$/,
  facebook: /^[0-9]{1,20}$/,
};

/** A board, `boards/{id}`. Only its owner can read or change it. */
export interface Board {
  id: string;
  ownerId: string;
  title: string;
  /** Its items, kept by the rules so a board cannot pass `BOARD_LIMITS.items`. */
  itemCount: number;
}

/** Where a top-level item sits on the board, in board pixels. A higher `z` is drawn above a lower one. */
export interface ItemPlacement {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

/** Where an item in a carousel sits in it. Items are shown from the lowest `position`. */
export interface CarouselSlot {
  carouselId: string;
  position: number;
}

export interface PhotoContent {
  kind: 'photo';
  /** The uploaded file's size, reserved against `BOARD_LIMITS.photoBytes` before it uploads. */
  bytes: number;
  contentType: PhotoType;
  alt: string;
  caption?: string;
}

export interface VideoContent {
  kind: 'video';
  provider: VideoProvider;
  videoId: string;
  caption?: string;
}

export interface TextContent {
  kind: 'text';
  text: string;
  color: HighlightColor;
}

/** A verse or a range of verses in one chapter. Only the reference is kept; the text comes from the translation shown. */
export interface VerseContent {
  kind: 'verse';
  startVerse: string;
  endVerse: string;
}

export interface CarouselContent {
  kind: 'carousel';
  title: string;
}

/** A link that opens another of the owner's boards. Only the board's id is kept; its title and picture are read. */
export interface BoardLinkContent {
  kind: 'boardLink';
  linkedBoardId: string;
}

export type BoardItemContent =
  | PhotoContent
  | VideoContent
  | TextContent
  | VerseContent
  | CarouselContent
  | BoardLinkContent;

/** An item that can go in a carousel: anything but another carousel or a board link. */
export type CarouselItemContent = Exclude<BoardItemContent, CarouselContent | BoardLinkContent>;

/** An item, `boards/{boardId}/items/{id}`: on the board itself, or in one of its carousels. */
export type BoardItem = {id: string; tags: string[]} & (
  | (BoardItemContent & ItemPlacement)
  | (CarouselItemContent & CarouselSlot)
);

/** Where a photo's file is in Cloud Storage. Keep in sync with `storage.rules`. */
export function photoPath(boardId: string, itemId: string): string {
  return `boards/${boardId}/${itemId}`;
}

/** A title as it is saved: trimmed, with runs of spaces made one. */
export function normalizeBoardTitle(title: string): string {
  return normalizeCollectionName(title);
}

export function isBoardTitle(title: string): boolean {
  return title.length > 0 && title.length <= BOARD_TEXT_LIMITS.title;
}

/**
 * A tag as it is saved: lowercase, trimmed, with runs of spaces made one, no leading `#` and no `|` (which the rules
 * join tags with), so `#Rest ` is `rest`.
 */
export function normalizeTag(tag: string): string {
  return normalizeCollectionName(normalizeCollectionName(tag.replaceAll('|', ' ')).replace(/^#+/, '')).toLowerCase();
}

export function isTag(tag: string): boolean {
  return tag.length > 0 && tag.length <= BOARD_TEXT_LIMITS.tag;
}

/** What the app asks the `deleteBoard` function to do. `apps/functions` imports only these types. */
export interface DeleteBoardRequest {
  boardId: string;
}

/** What `deleteBoard` deleted along with the board. */
export interface DeleteBoardResult {
  deletedItems: number;
}
