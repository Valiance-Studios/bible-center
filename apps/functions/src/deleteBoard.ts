import type {DeleteBoardRequest, DeleteBoardResult} from '@bible-center/core';
import type {AccountHolder} from './caller.ts';

import {HttpsError} from 'firebase-functions/v2/https';
import {lowered} from './counts.ts';
import {db, photoBucket} from './firebase.ts';

/** Items deleted in one transaction. Firestore takes up to 500 writes in one; the board and the user's record are two more. */
export const DELETE_BATCH_SIZE = 498;

/**
 * The request as sent, checked, since anything can arrive over the network. Ids are Firestore's own; keep in sync with
 * `isDocumentId` in `firestore.rules`.
 */
export function parseDeleteBoardRequest(data: unknown): DeleteBoardRequest {
  const {boardId} = (data ?? {}) as Record<string, unknown>;

  if (typeof boardId !== 'string' || !/^[A-Za-z0-9]{1,40}$/.test(boardId)) {
    throw new HttpsError('invalid-argument', 'Name the board to delete.');
  }

  return {boardId};
}

/** Deletes every photo file on a board. They are under one prefix; keep in sync with `photoPath` in packages/core. */
export async function deleteBoardPhotos(boardId: string): Promise<void> {
  await photoBucket().deleteFiles({prefix: `boards/${boardId}/`});
}

/**
 * Deletes up to a batch of a board's items in one transaction, lowering the board's `itemCount` and the owner's
 * `photoBytes` by as much, and says how many it deleted.
 */
async function deleteItemBatch(uid: string, boardId: string, batchSize: number): Promise<number> {
  const userRef = db.doc(`users/${uid}`);
  const boardRef = db.doc(`boards/${boardId}`);
  const items = boardRef.collection('items').limit(batchSize);

  return db.runTransaction(async (transaction) => {
    const [record, board, found] = await Promise.all([
      transaction.get(userRef),
      transaction.get(boardRef),
      transaction.get(items),
    ]);
    let bytes = 0;

    for (const item of found.docs) {
      const size: unknown = item.get('bytes');

      if (typeof size === 'number') {
        bytes += size;
      }

      transaction.delete(item.ref);
    }

    if (board.exists && found.size > 0) {
      transaction.update(boardRef, {itemCount: lowered(board.get('itemCount'), found.size)});
    }

    if (record.exists && bytes > 0) {
      transaction.update(userRef, {photoBytes: lowered(record.get('photoBytes'), bytes)});
    }

    return found.size;
  });
}

/**
 * Deletes one of the caller's boards with its items and photos. The photos go first, then the items, so a failure
 * partway leaves the board to delete again. Then the board goes, after which the rules refuse items on it, and a last
 * sweep catches any added meanwhile.
 */
export async function deleteBoard(
  {uid}: AccountHolder,
  {boardId}: DeleteBoardRequest,
  batchSize = DELETE_BATCH_SIZE,
): Promise<DeleteBoardResult> {
  const userRef = db.doc(`users/${uid}`);
  const boardRef = db.doc(`boards/${boardId}`);
  const board = await boardRef.get();

  // Someone else's board answers as missing, so nobody learns which ids exist.
  if (!board.exists || board.get('ownerId') !== uid) {
    throw new HttpsError('not-found', 'That board no longer exists.');
  }

  let deletedItems = 0;

  const sweep = async () => {
    let deleted: number;

    await deleteBoardPhotos(boardId);

    do {
      deleted = await deleteItemBatch(uid, boardId, batchSize);
      deletedItems += deleted;
    } while (deleted === batchSize);
  };

  await sweep();
  await db.runTransaction(async (transaction) => {
    const [record, current] = await Promise.all([transaction.get(userRef), transaction.get(boardRef)]);

    if (!current.exists) {
      return;
    }

    transaction.delete(boardRef);

    if (record.exists) {
      transaction.update(userRef, {boardCount: lowered(record.get('boardCount'), 1)});
    }
  });
  await sweep();

  return {deletedItems};
}

/** Deletes every board an account owns, with their items and photos, as its account is deleted. */
export async function deleteBoardsOf(uid: string): Promise<void> {
  const boards = await db.collection('boards').where('ownerId', '==', uid).get();

  for (const board of boards.docs) {
    await deleteBoardPhotos(board.id);
    await db.recursiveDelete(board.ref);
  }
}
