import type {DocumentData, Transaction} from 'firebase/firestore';

import type {
  BoardItemContent,
  BoardItemKind,
  CarouselItemContent,
  CarouselSlot,
  ItemPlacement,
} from '@bible-center/core';

import {
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';

import {BOARD_LIMITS, isHighlightColor, PHOTO_TYPES, VIDEO_ID_PATTERNS, VIDEO_PROVIDERS} from '@bible-center/core';

import {boardsCollection, itemsOf} from './boards';
import {db} from './firestore';
import {fetchFromServer} from './serverQuery';
import {readUserRecord, userRecordRef} from './userRecord';

/** What an item holds: a photo, a video, text, a verse, a carousel or a link to another board. */
export type ItemContent = BoardItemContent;

/** What an item in a carousel holds: anything but another carousel or a board link. */
export type ChildContent = CarouselItemContent;

/** An item on the board itself, where it sits and what it holds. */
export type PlacedItem = {id: string; tags: string[]} & ItemContent & ItemPlacement;

/** An item in one of the board's carousels. */
export type SlotItem = {id: string; tags: string[]} & ChildContent & CarouselSlot;

export type StoredItem = PlacedItem | SlotItem;

/** A board's items: those on the board itself, and those in its carousels. */
export interface BoardItems {
  placed: PlacedItem[];
  slots: SlotItem[];
}

/** Which limit stopped an item being added. */
export type BoardLimit = 'items' | 'photoBytes';

/** An item that would pass a board's limits, found before the rules would refuse it. */
export class BoardLimitError extends Error {
  readonly limit: BoardLimit;

  constructor(limit: BoardLimit) {
    super(`The ${limit} limit is reached.`);
    this.limit = limit;
  }
}

export function boardLimitOf(error: unknown): BoardLimit | null {
  return error instanceof BoardLimitError ? error.limit : null;
}

export function isSlotItem(item: StoredItem): item is SlotItem {
  return 'carouselId' in item;
}

/** Where an item sits on the board, in the shape the rules check (whole board pixels). */
function placementOf({x, y, w, h, z}: ItemPlacement): ItemPlacement {
  return {x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), z: Math.round(z)};
}

function whereOf(item: StoredItem): DocumentData {
  return isSlotItem(item) ? {carouselId: item.carouselId, position: item.position} : placementOf(item);
}

/** An optional caption as it is written: left out when empty, or removed from an item that had one. */
function captionField(caption: string | undefined, isUpdate: boolean): DocumentData {
  if (caption) {
    return {caption};
  }

  return isUpdate ? {caption: deleteField()} : {};
}

function contentFields(content: ItemContent, isUpdate: boolean): DocumentData {
  switch (content.kind) {
    case 'photo':
      return {
        kind: 'photo',
        bytes: content.bytes,
        contentType: content.contentType,
        alt: content.alt,
        ...captionField(content.caption, isUpdate),
      };
    case 'video':
      return {
        kind: 'video',
        provider: content.provider,
        videoId: content.videoId,
        ...captionField(content.caption, isUpdate),
      };
    case 'text':
      return {kind: 'text', text: content.text, color: content.color};
    case 'verse':
      return {kind: 'verse', startVerse: content.startVerse, endVerse: content.endVerse};
    case 'carousel':
      return {kind: 'carousel', title: content.title};
    case 'boardLink':
      return {kind: 'boardLink', linkedBoardId: content.linkedBoardId};
  }
}

function optionalCaption(data: DocumentData): {caption?: string} {
  return typeof data.caption === 'string' && data.caption ? {caption: data.caption} : {};
}

/** What an item holds, or null for one the board cannot show. */
function parseContent(data: DocumentData): ItemContent | null {
  const kind = data.kind as BoardItemKind;

  if (kind === 'text' && typeof data.text === 'string' && isHighlightColor(data.color)) {
    return {kind, text: data.text, color: data.color};
  }

  if (kind === 'verse' && typeof data.startVerse === 'string' && typeof data.endVerse === 'string') {
    return {kind, startVerse: data.startVerse, endVerse: data.endVerse};
  }

  if (
    kind === 'photo' &&
    typeof data.bytes === 'number' &&
    PHOTO_TYPES.includes(data.contentType) &&
    typeof data.alt === 'string'
  ) {
    return {kind, bytes: data.bytes, contentType: data.contentType, alt: data.alt, ...optionalCaption(data)};
  }

  if (
    kind === 'video' &&
    VIDEO_PROVIDERS.includes(data.provider) &&
    typeof data.videoId === 'string' &&
    VIDEO_ID_PATTERNS[data.provider as (typeof VIDEO_PROVIDERS)[number]].test(data.videoId)
  ) {
    return {kind, provider: data.provider, videoId: data.videoId, ...optionalCaption(data)};
  }

  if (kind === 'carousel' && typeof data.title === 'string') {
    return {kind, title: data.title};
  }

  if (kind === 'boardLink' && typeof data.linkedBoardId === 'string') {
    return {kind, linkedBoardId: data.linkedBoardId};
  }

  return null;
}

/** An item as the board shows it, or null for one it cannot. */
export function parseStoredItem(id: string, data: DocumentData): StoredItem | null {
  const tags = Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [];
  const content = parseContent(data);

  if (!content) {
    return null;
  }

  if (typeof data.carouselId === 'string' && typeof data.position === 'number') {
    return content.kind === 'carousel' || content.kind === 'boardLink'
      ? null
      : {id, tags, ...content, carouselId: data.carouselId, position: data.position};
  }

  if (!['x', 'y', 'w', 'h', 'z'].every((key) => typeof data[key] === 'number')) {
    return null;
  }

  return {id, tags, ...content, ...placementOf(data as ItemPlacement)};
}

function sortItems(items: StoredItem[]): BoardItems {
  return {
    placed: items.filter((item): item is PlacedItem => !isSlotItem(item)),
    slots: items.filter(isSlotItem),
  };
}

/** Every item on a board that it can show, on the board itself and in its carousels. */
export async function listItems(boardId: string): Promise<BoardItems> {
  const documents = await fetchFromServer(query(itemsOf(boardId)));

  return sortItems(documents.flatMap((document) => parseStoredItem(document.id, document.data()) ?? []));
}

/** How many items a board's card reads to draw its preview. */
export const PREVIEW_ITEM_COUNT = 20;

/** A few of a board's items, for its card on the Boards page. Items in carousels are left out. */
export async function listPreviewItems(boardId: string): Promise<PlacedItem[]> {
  const snapshot = await getDocs(query(itemsOf(boardId), limit(PREVIEW_ITEM_COUNT)));

  return sortItems(snapshot.docs.flatMap((document) => parseStoredItem(document.id, document.data()) ?? [])).placed;
}

/** A new item's id, known before it is written so the board can show it straight away. */
export function newItemId(boardId: string): string {
  return doc(itemsOf(boardId)).id;
}

/** The size of the photos a user keeps, across all their boards. */
export async function getPhotoBytes(uid: string): Promise<number> {
  const bytes: unknown = (await getDoc(userRecordRef(uid))).get('photoBytes');

  return typeof bytes === 'number' ? bytes : 0;
}

function photoBytesOf(item: StoredItem | null): number {
  return item?.kind === 'photo' ? item.bytes : 0;
}

/**
 * Moves the owner's `photoBytes` by the change in an item's photo, naming it, in the same write, as the rules
 * require. Refuses a change past `BOARD_LIMITS.photoBytes`.
 */
async function movePhotoBytes(
  transaction: Transaction,
  uid: string,
  boardId: string,
  itemId: string,
  by: number,
): Promise<void> {
  const record = await readUserRecord(transaction, uid);
  const now = typeof record.photoBytes === 'number' ? record.photoBytes : 0;

  if (by > 0 && now + by > BOARD_LIMITS.photoBytes) {
    throw new BoardLimitError('photoBytes');
  }

  transaction.set(
    userRecordRef(uid),
    {photoBytes: Math.max(0, now + by), photoChange: `${boardId}/${itemId}`},
    {merge: true},
  );
}

/**
 * Adds an item, counting it on its board, naming it, in the same write, and reserving a photo's size on its owner's
 * record. Rejects with `BoardLimitError` past `BOARD_LIMITS.items` or `BOARD_LIMITS.photoBytes`.
 */
export async function addItem(uid: string, boardId: string, item: StoredItem): Promise<void> {
  const board = doc(boardsCollection(), boardId);

  await runTransaction(db, async (transaction) => {
    const itemCount = Number((await transaction.get(board)).get('itemCount') ?? 0);

    if (itemCount >= BOARD_LIMITS.items) {
      throw new BoardLimitError('items');
    }

    if (item.kind === 'photo') {
      await movePhotoBytes(transaction, uid, boardId, item.id, item.bytes);
    }

    transaction.set(doc(itemsOf(boardId), item.id), {
      ...contentFields(item, false),
      ...whereOf(item),
      tags: item.tags,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    transaction.update(board, {itemCount: itemCount + 1, itemChange: item.id, updatedAt: serverTimestamp()});
  });
}

/** Saves where an item sits on the board, marking the board as edited in the same write. */
export async function savePlacement(boardId: string, itemId: string, placement: ItemPlacement): Promise<void> {
  const batch = writeBatch(db);

  batch.update(doc(itemsOf(boardId), itemId), {...placementOf(placement), updatedAt: serverTimestamp()});
  batch.update(doc(boardsCollection(), boardId), {updatedAt: serverTimestamp()});
  await batch.commit();
}

/**
 * Saves what an item holds, its tags, and where it sits, marking the board as edited. A photo of another size moves
 * its owner's `photoBytes` in the same write.
 */
export async function saveItem(uid: string, boardId: string, before: StoredItem, after: StoredItem): Promise<void> {
  const fields = {
    ...contentFields(after, true),
    ...whereOf(after),
    tags: after.tags,
    updatedAt: serverTimestamp(),
  };
  const itemRef = doc(itemsOf(boardId), after.id);
  const boardRef = doc(boardsCollection(), boardId);
  const bytesBy = photoBytesOf(after) - photoBytesOf(before);

  if (bytesBy === 0) {
    const batch = writeBatch(db);

    batch.update(itemRef, fields);
    batch.update(boardRef, {updatedAt: serverTimestamp()});
    await batch.commit();

    return;
  }

  await runTransaction(db, async (transaction) => {
    await movePhotoBytes(transaction, uid, boardId, after.id, bytesBy);
    transaction.update(itemRef, fields);
    transaction.update(boardRef, {updatedAt: serverTimestamp()});
  });
}

/** Deletes an item, taking it off its board's count, naming it, and freeing a photo's size, in the same write. */
export async function deleteItem(uid: string, boardId: string, item: StoredItem): Promise<void> {
  const board = doc(boardsCollection(), boardId);

  await runTransaction(db, async (transaction) => {
    const itemCount = Number((await transaction.get(board)).get('itemCount') ?? 0);

    if (item.kind === 'photo') {
      await movePhotoBytes(transaction, uid, boardId, item.id, -item.bytes);
    }

    transaction.delete(doc(itemsOf(boardId), item.id));
    transaction.update(board, {itemCount: itemCount - 1, itemChange: item.id, updatedAt: serverTimestamp()});
  });
}
