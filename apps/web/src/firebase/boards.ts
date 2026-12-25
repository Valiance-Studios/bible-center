import type {Board, DeleteBoardRequest, DeleteBoardResult} from '@bible-center/core';

import {
  collection,
  doc,
  getCountFromServer,
  getDocFromServer,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

import {FirebaseError} from 'firebase/app';
import {httpsCallable} from 'firebase/functions';
import {functions} from './functions';
import {db} from './firestore';
import {fetchFromServer} from './serverQuery';
import {addToCount, readUserRecord} from './userRecord';

/** A board as the Boards page lists it. */
export interface BoardSummary extends Board {
  updatedAt: Date;
}

/** Mirrors `boards/{boardId}` in `firestore.rules`. */
export function boardsCollection() {
  return collection(db, 'boards');
}

export function itemsOf(boardId: string) {
  return collection(db, 'boards', boardId, 'items');
}

/** A user's boards, most recently edited first. The rules let them read only their own. */
export async function listBoards(uid: string): Promise<BoardSummary[]> {
  const documents = await fetchFromServer(
    query(boardsCollection(), where('ownerId', '==', uid), orderBy('updatedAt', 'desc')),
  );

  return documents.map((document) => {
    const updatedAt: unknown = document.get('updatedAt');

    return {
      id: document.id,
      ownerId: uid,
      title: String(document.get('title')),
      itemCount: Number(document.get('itemCount')),
      updatedAt: updatedAt instanceof Timestamp ? updatedAt.toDate() : new Date(),
    };
  });
}

/** One of the user's boards, or null if there is none by this id that they can open. */
export async function getBoard(boardId: string): Promise<Board | null> {
  try {
    const snapshot = await getDocFromServer(doc(boardsCollection(), boardId));

    return snapshot.exists()
      ? {
          id: snapshot.id,
          ownerId: String(snapshot.get('ownerId')),
          title: String(snapshot.get('title')),
          itemCount: Number(snapshot.get('itemCount')),
        }
      : null;
  } catch (error) {
    // The rules answer someone else's board as refused, which the page shows as missing.
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      return null;
    }

    throw error;
  }
}

/** Adds an empty board, counting it on the user's record. Rejects with `WriteLimitError` once they have as many as allowed. */
export async function createBoard(uid: string, title: string): Promise<string> {
  const reference = doc(boardsCollection());

  await runTransaction(db, async (transaction) => {
    const record = await readUserRecord(transaction, uid);

    addToCount(transaction, uid, record, 'boards');
    transaction.set(reference, {
      ownerId: uid,
      title,
      itemCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return reference.id;
}

export async function renameBoard(boardId: string, title: string): Promise<void> {
  await updateDoc(doc(boardsCollection(), boardId), {title, updatedAt: serverTimestamp()});
}

/** How many photos a board holds, for the question before deleting it. */
export async function countPhotos(boardId: string): Promise<number> {
  const snapshot = await getCountFromServer(query(itemsOf(boardId), where('kind', '==', 'photo')));

  return snapshot.data().count;
}

const callDeleteBoard = httpsCallable<DeleteBoardRequest, DeleteBoardResult>(functions, 'deleteBoard');

/**
 * Deletes a board with its items and photos through the `deleteBoard` function, since the rules accept only one
 * change to each count per write.
 */
export async function deleteBoard(boardId: string): Promise<DeleteBoardResult> {
  return (await callDeleteBoard({boardId})).data;
}
