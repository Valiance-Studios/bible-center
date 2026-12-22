import type {DocumentData} from 'firebase/firestore';

import type {BoardItemKind, ItemPlacement, TextContent, VerseContent} from '@bible-center/core';

import {doc, getDocs, limit, query, runTransaction, serverTimestamp, writeBatch} from 'firebase/firestore';

import {isHighlightColor} from '@bible-center/core';
import {boardsCollection, itemsOf} from './boards';
import {db} from './index';
import {fetchFromServer} from './serverQuery';

/** What the board can show and add so far. Photos, videos and carousels come next. */
export type ItemContent = TextContent | VerseContent;

/** An item on the board itself, where it sits and what it holds. */
export type PlacedItem = {id: string; tags: string[]} & ItemContent & ItemPlacement;

/** Where an item sits on the board, in the shape the rules check (whole board pixels). */
function placementOf({x, y, w, h, z}: ItemPlacement): ItemPlacement {
  return {x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), z: Math.round(z)};
}

function contentOf(content: ItemContent): DocumentData {
  return content.kind === 'text'
    ? {kind: 'text', text: content.text, color: content.color}
    : {kind: 'verse', startVerse: content.startVerse, endVerse: content.endVerse};
}

function isPlacement(data: DocumentData): boolean {
  return ['x', 'y', 'w', 'h', 'z'].every((key) => typeof data[key] === 'number');
}

/** An item as the board shows it, or null for one it cannot show yet, or one in a carousel. */
export function parsePlacedItem(id: string, data: DocumentData): PlacedItem | null {
  const tags = Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [];
  const kind = data.kind as BoardItemKind;

  if (!isPlacement(data)) {
    return null;
  }

  const placement = placementOf(data as ItemPlacement);

  if (kind === 'text' && typeof data.text === 'string' && isHighlightColor(data.color)) {
    return {id, tags, kind, text: data.text, color: data.color, ...placement};
  }

  if (kind === 'verse' && typeof data.startVerse === 'string' && typeof data.endVerse === 'string') {
    return {id, tags, kind, startVerse: data.startVerse, endVerse: data.endVerse, ...placement};
  }

  return null;
}

/** Every item on a board that it can show. */
export async function listItems(boardId: string): Promise<PlacedItem[]> {
  const documents = await fetchFromServer(query(itemsOf(boardId)));

  return documents.flatMap((document) => parsePlacedItem(document.id, document.data()) ?? []);
}

/** How many items a board's card reads to draw its preview. */
export const PREVIEW_ITEM_COUNT = 20;

/** A few of a board's items, for its card on the Boards page. */
export async function listPreviewItems(boardId: string): Promise<PlacedItem[]> {
  const snapshot = await getDocs(query(itemsOf(boardId), limit(PREVIEW_ITEM_COUNT)));

  return snapshot.docs.flatMap((document) => parsePlacedItem(document.id, document.data()) ?? []);
}

/** A new item's id, known before it is written so the board can show it straight away. */
export function newItemId(boardId: string): string {
  return doc(itemsOf(boardId)).id;
}

/**
 * Adds an item, counting it on its board, naming it, in the same write. The rules refuse it past
 * `BOARD_LIMITS.items`.
 */
export async function addItem(boardId: string, item: PlacedItem): Promise<void> {
  const board = doc(boardsCollection(), boardId);

  await runTransaction(db, async (transaction) => {
    const itemCount = Number((await transaction.get(board)).get('itemCount') ?? 0);

    transaction.set(doc(itemsOf(boardId), item.id), {
      ...contentOf(item),
      ...placementOf(item),
      tags: item.tags,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    transaction.update(board, {itemCount: itemCount + 1, itemChange: item.id, updatedAt: serverTimestamp()});
  });
}

/** Changes what an item holds and its tags, or where it sits, marking the board as edited in the same write. */
export async function updateItem(
  boardId: string,
  itemId: string,
  change: {content: ItemContent; tags: string[]} | {placement: ItemPlacement},
): Promise<void> {
  const batch = writeBatch(db);
  const fields =
    'placement' in change ? placementOf(change.placement) : {...contentOf(change.content), tags: change.tags};

  batch.update(doc(itemsOf(boardId), itemId), {...fields, updatedAt: serverTimestamp()});
  batch.update(doc(boardsCollection(), boardId), {updatedAt: serverTimestamp()});
  await batch.commit();
}

/** Deletes an item, taking it off its board's count, naming it, in the same write. */
export async function deleteItem(boardId: string, itemId: string): Promise<void> {
  const board = doc(boardsCollection(), boardId);

  await runTransaction(db, async (transaction) => {
    const itemCount = Number((await transaction.get(board)).get('itemCount') ?? 0);

    transaction.delete(doc(itemsOf(boardId), itemId));
    transaction.update(board, {itemCount: itemCount - 1, itemChange: itemId, updatedAt: serverTimestamp()});
  });
}
