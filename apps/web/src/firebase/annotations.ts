import type {
  DocumentData,
  DocumentReference,
  QueryConstraint,
  QueryDocumentSnapshot,
  Transaction,
  UpdateData,
} from 'firebase/firestore';

import type {Annotation, AnnotationOrder, AnnotationType, HighlightColor, VerseId} from '@bible-center/core';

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

import {db} from './firestore';
import {fetchFromServer} from './serverQuery';
import {addToCount, readUserRecord, takeFromCount} from './userRecord';

/** An annotation before it is saved, keeping each kind's own fields. */
export type NewAnnotation = Annotation extends infer Kind
  ? Kind extends Annotation
    ? Omit<Kind, 'id'>
    : never
  : never;

/** Where the next page of annotations starts. Only this module looks inside it. */
export type AnnotationCursor = QueryDocumentSnapshot;

export interface AnnotationPageRequest {
  /** Only annotations of this type, or every type when null. */
  type: AnnotationType | null;
  /** Only the bookmarks in this collection, when set. Only bookmarks have one, so it stands in for `type`. */
  collectionId: string | null;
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
 * Each ordering, alone and after a type or collection filter, needs an index in `firestore.indexes.json`.
 */
const ORDERINGS: Record<AnnotationOrder, QueryConstraint[]> = {
  recent: [orderBy('createdAt', 'desc')],
  bible: [orderBy('startVerse'), orderBy('endVerse')],
};

/** Mirrors `users/{uid}/annotations` in `firestore.rules`. */
export function annotationsOf(uid: string) {
  return collection(db, 'users', uid, 'annotations');
}

function toAnnotation(document: QueryDocumentSnapshot): Annotation {
  const data = document.data() as NewAnnotation;
  const base = {id: document.id, chapterId: data.chapterId, startVerse: data.startVerse, endVerse: data.endVerse};

  switch (data.type) {
    case 'highlight':
      return {...base, type: data.type, color: data.color};
    case 'bookmark':
      return {...base, type: data.type, collectionId: data.collectionId};
    case 'note':
      return {...base, type: data.type, text: data.text};
  }
}

export async function listChapterAnnotations(uid: string, chapterId: string): Promise<Annotation[]> {
  const documents = await fetchFromServer(query(annotationsOf(uid), where('chapterId', '==', chapterId)));

  return documents.map(toAnnotation);
}

/** One page of a user's annotations. It asks for one more than a page, to know whether another follows. */
export async function listAnnotationPage(
  uid: string,
  {type, collectionId, order, after, pageSize}: AnnotationPageRequest,
): Promise<AnnotationPage> {
  const filter = collectionId ? [where('collectionId', '==', collectionId)] : type ? [where('type', '==', type)] : [];
  const documents = await fetchFromServer(
    query(
      annotationsOf(uid),
      ...filter,
      ...ORDERINGS[order],
      ...(after ? [startAfter(after)] : []),
      limit(pageSize + 1),
    ),
  );
  const page = documents.slice(0, pageSize);

  return {annotations: page.map(toAnnotation), next: documents.length > pageSize ? (page.at(-1) ?? null) : null};
}

/**
 * Adds an annotation, counting it on the user's record, in one transaction with any `alongside` writes.
 * Rejects with `WriteLimitError` once the user has as many as `WRITE_LIMITS` allows, writing nothing.
 */
export async function addAnnotation(
  uid: string,
  annotation: NewAnnotation,
  alongside: (transaction: Transaction) => void = () => {},
): Promise<void> {
  await runTransaction(db, async (transaction) => {
    const record = await readUserRecord(transaction, uid);

    addToCount(transaction, uid, record, 'annotations');
    transaction.set(doc(annotationsOf(uid)), {
      ...annotation,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    alongside(transaction);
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
 * Each new piece and each removal changes the count, which the rules accept once per write, so those go one after
 * another; updates leave it alone. The last new piece is saved in one write with every update, so a split, which
 * trims a highlight and adds the part after it, happens whole or not at all. Any other new pieces go first: should one
 * fail, as when the list is full, nothing has been trimmed yet, and what was saved only repeats verses that were
 * already highlighted. Removals go last.
 */
export async function writeHighlights(uid: string, {updates, creates, removes}: HighlightWrites): Promise<void> {
  /** Hands each update to a transaction or a batch. */
  const updateEach = (update: (reference: DocumentReference, data: UpdateData<DocumentData>) => void) => {
    for (const {id, startVerse, endVerse, color} of updates) {
      update(doc(annotationsOf(uid), id), {startVerse, endVerse, color, updatedAt: serverTimestamp()});
    }
  };
  const last = creates.at(-1);

  for (const annotation of creates.slice(0, -1)) {
    await addAnnotation(uid, annotation);
  }

  if (last) {
    await addAnnotation(uid, last, (transaction) =>
      updateEach((reference, data) => transaction.update(reference, data)),
    );
  } else if (updates.length > 0) {
    const batch = writeBatch(db);

    updateEach((reference, data) => batch.update(reference, data));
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
