import type {Annotation, AnnotationOrder, AnnotationType, HighlightColor, VerseId} from '@bible-center/core';
import type {QueryConstraint, QueryDocumentSnapshot} from 'firebase/firestore';

import {
  collection,
  doc,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db} from './index';
import {fetchFromServer} from './serverQuery';
import {addToCount, readUserRecord, takeFromCount} from './userRecord';

export type NewAnnotation = Omit<Annotation, 'id'>;

/** Where the next page of annotations starts. Only this module looks inside it. */
export type AnnotationCursor = QueryDocumentSnapshot;

export interface AnnotationPageRequest {
  /** Only annotations of this type, or every type when null. */
  type: AnnotationType | null;
  order: AnnotationOrder;
  /** The previous page's `next`, or null for the first page. */
  after: AnnotationCursor | null;
  pageSize: number;
}

export interface AnnotationPage {
  annotations: Annotation[];
  /** Null when this is the last page. */
  next: AnnotationCursor | null;
}

/**
 * Verse ids sort canonically as plain strings, so Bible order is theirs. Firestore breaks ties by document id.
 * Each ordering, alone and after a type filter, needs an index in `firestore.indexes.json`.
 */
const ORDERINGS: Record<AnnotationOrder, QueryConstraint[]> = {
  recent: [orderBy('createdAt', 'desc')],
  bible: [orderBy('startVerse'), orderBy('endVerse')],
};

/** Mirrors `users/{uid}/annotations` in `firestore.rules`. */
function annotationsOf(uid: string) {
  return collection(db, 'users', uid, 'annotations');
}

function toAnnotation(document: QueryDocumentSnapshot): Annotation {
  const {type, chapterId, startVerse, endVerse, text, color} = document.data() as NewAnnotation;

  return {
    id: document.id,
    type,
    chapterId,
    startVerse,
    endVerse,
    ...(text === undefined ? {} : {text}),
    ...(color === undefined ? {} : {color}),
  };
}

export async function listChapterAnnotations(uid: string, chapterId: string): Promise<Annotation[]> {
  const documents = await fetchFromServer(query(annotationsOf(uid), where('chapterId', '==', chapterId)));

  return documents.map(toAnnotation);
}

/** One page of a user's annotations. It asks for one more than a page, to know whether another follows. */
export async function listAnnotationPage(
  uid: string,
  {type, order, after, pageSize}: AnnotationPageRequest,
): Promise<AnnotationPage> {
  const documents = await fetchFromServer(
    query(
      annotationsOf(uid),
      ...(type ? [where('type', '==', type)] : []),
      ...ORDERINGS[order],
      ...(after ? [startAfter(after)] : []),
      limit(pageSize + 1),
    ),
  );
  const page = documents.slice(0, pageSize);

  return {annotations: page.map(toAnnotation), next: documents.length > pageSize ? (page.at(-1) ?? null) : null};
}

/** Rejects with `WriteLimitError` once the user has as many as `WRITE_LIMITS` allows. */
export async function addAnnotation(uid: string, annotation: NewAnnotation): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const record = await readUserRecord(transaction, uid);

    addToCount(transaction, uid, record, 'annotations');
    transaction.set(doc(annotationsOf(uid)), {
      ...annotation,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateNoteText(uid: string, annotationId: string, text: string): Promise<void> {
  await updateDoc(doc(annotationsOf(uid), annotationId), {text, updatedAt: serverTimestamp()});
}

/** An existing highlight's new verses and color. */
export interface HighlightUpdate {
  id: string;
  startVerse: VerseId;
  endVerse: VerseId;
  color: HighlightColor;
}

/** The writes that change a chapter's highlights; see `paintHighlights` in `@bible-center/core`. */
export interface HighlightWrites {
  updates: HighlightUpdate[];
  creates: NewAnnotation[];
  removes: string[];
}

/**
 * Updates leave the count alone, so they go together in one write. Each new piece and each removal changes the
 * count, which the rules accept once per write, so those go one after another. New pieces go first: when the list
 * is full, the change stops before anything is trimmed away.
 */
export async function writeHighlights(uid: string, {updates, creates, removes}: HighlightWrites): Promise<void> {
  for (const annotation of creates) {
    await addAnnotation(uid, annotation);
  }

  if (updates.length > 0) {
    const batch = writeBatch(db);

    for (const {id, startVerse, endVerse, color} of updates) {
      batch.update(doc(annotationsOf(uid), id), {startVerse, endVerse, color, updatedAt: serverTimestamp()});
    }

    await batch.commit();
  }

  await removeAnnotations(uid, removes);
}

export async function removeAnnotation(uid: string, annotationId: string): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const record = await readUserRecord(transaction, uid);

    takeFromCount(transaction, uid, record, 'annotations', annotationId);
    transaction.delete(doc(annotationsOf(uid), annotationId));
  });
}

/**
 * Removes several, one after another. Each removal lowers the count on the user's record, and the rules accept only
 * one change to it per write, so removals made at the same moment would be refused rather than retried.
 */
export async function removeAnnotations(uid: string, annotationIds: readonly string[]): Promise<void> {
  for (const annotationId of annotationIds) {
    await removeAnnotation(uid, annotationId);
  }
}
