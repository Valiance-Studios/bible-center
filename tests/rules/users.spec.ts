import type {Firestore} from 'firebase/firestore';

import {describe, it} from 'vite-plus/test';
import {assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {ALICE, BOB, createCounted, dbFor, deleteCounted, MALLORY, useRulesTestEnvironment} from './support';

/** A valid annotation, a yellow highlight unless the overrides give another type. Bookmarks are in Bookmarks. */
function annotation(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const type = overrides['type'] ?? 'highlight';

  return {
    type,
    ...(type === 'highlight' ? {color: 'yellow'} : {}),
    ...(type === 'bookmark' ? {collectionId: 'default'} : {}),
    chapterId: '43003',
    startVerse: '43003016',
    endVerse: '43003018',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function annotationsOf(db: Firestore, uid: string) {
  return collection(db, 'users', uid, 'annotations');
}

/** Adds an annotation the way the app does, counting it on the owner's record. */
function addAnnotation(db: Firestore, uid: string, data: Record<string, unknown>) {
  return createCounted(doc(annotationsOf(db, uid)), data, 'annotationCount');
}

useRulesTestEnvironment(async (db) => {
  // Bob has as many annotations as anyone may keep.
  await setDoc(doc(db, 'users', BOB), {annotationCount: 5000});
  await setDoc(doc(db, 'users', ALICE, 'annotations', 'existing'), annotation());
  await setDoc(doc(db, 'users', ALICE, 'annotations', 'existing-note'), annotation({type: 'note', text: 'Old words.'}));
  await setDoc(doc(db, 'users', ALICE, 'collections', 'default'), {name: 'Bookmarks'});
  await setDoc(doc(db, 'users', ALICE, 'annotations', 'existing-bookmark'), annotation({type: 'bookmark'}));
  // A highlight saved before there was a choice of color.
  const legacy = annotation();

  delete legacy['color'];
  await setDoc(doc(db, 'users', ALICE, 'annotations', 'legacy-highlight'), legacy);
});

describe('annotations', () => {
  it('lets a member manage their own', async () => {
    const db = dbFor(ALICE);

    await assertSucceeds(addAnnotation(db, ALICE, annotation()));
    await assertSucceeds(getDocs(query(annotationsOf(db, ALICE), where('chapterId', '==', '43003'))));
    // My verses lists all of them at once.
    await assertSucceeds(getDocs(annotationsOf(db, ALICE)));
    // Once counted, every delete lowers the count, even of an annotation made before counts.
    await assertSucceeds(
      deleteCounted(doc(annotationsOf(db, ALICE), 'existing'), 'annotationCount', 'annotationChange'),
    );
  });

  it('accepts a single verse, a range, and each type', async () => {
    const db = dbFor(ALICE);

    await assertSucceeds(addAnnotation(db, ALICE, annotation({startVerse: '43003016', endVerse: '43003016'})));
    await assertSucceeds(addAnnotation(db, ALICE, annotation({type: 'bookmark'})));
    await assertSucceeds(addAnnotation(db, ALICE, annotation({type: 'note', text: 'My note.'})));
  });

  it.each(['yellow', 'green', 'blue', 'orange', 'purple'])('accepts a %s highlight', async (color) => {
    await assertSucceeds(addAnnotation(dbFor(ALICE), ALICE, annotation({color})));
  });

  it('requires a color on a highlight', async () => {
    const withoutColor = annotation();

    delete withoutColor['color'];

    await assertFails(addAnnotation(dbFor(ALICE), ALICE, withoutColor));
  });

  it("never lets one user reach another user's", async () => {
    const db = dbFor(BOB);

    await assertFails(getDocs(annotationsOf(db, ALICE)));
    await assertFails(getDoc(doc(annotationsOf(db, ALICE), 'existing')));
    await assertFails(addAnnotation(db, ALICE, annotation()));
    await assertFails(deleteDoc(doc(annotationsOf(db, ALICE), 'existing')));
  });

  it('lets anyone with a verified email annotate, on their first visit', async () => {
    await assertSucceeds(addAnnotation(dbFor(MALLORY), MALLORY, annotation()));
    await assertSucceeds(getDocs(annotationsOf(dbFor(MALLORY), MALLORY)));
  });

  it('requires a verified email and a sign-in', async () => {
    await assertFails(addAnnotation(dbFor(ALICE, false), ALICE, annotation()));
    await assertFails(getDocs(annotationsOf(dbFor(ALICE, false), ALICE)));
    await assertFails(getDocs(annotationsOf(dbFor(null), ALICE)));
  });

  it.each([
    ['an unknown type', {type: 'scribble'}],
    ['an extra field', {tag: 'red'}],
    ['an unknown color', {color: 'red'}],
    ['a color on a bookmark', {type: 'bookmark', color: 'yellow'}],
    ['a bookmark in a collection that does not exist', {type: 'bookmark', collectionId: 'missing'}],
    ['a collection on a highlight', {collectionId: 'default'}],
    ['a color on a note', {type: 'note', text: 'My note.', color: 'yellow'}],
    ['a malformed verse id', {startVerse: '4300316'}],
    ['a backwards range', {startVerse: '43003018', endVerse: '43003016'}],
    ['a range across chapters', {endVerse: '43004001'}],
    ['a chapter id that does not match', {chapterId: '43004'}],
    ['text on a highlight', {text: 'Not a note.'}],
    ['a note with no text', {type: 'note'}],
    ['a blank note', {type: 'note', text: '   '}],
    ['an oversized note', {type: 'note', text: 'x'.repeat(2001)}],
    ['a client-chosen time', {createdAt: new Date(0)}],
  ])('rejects %s', async (_, overrides) => {
    await assertFails(addAnnotation(dbFor(ALICE), ALICE, annotation(overrides)));
  });

  it('requires a bookmark to be in a collection', async () => {
    const withoutCollection = annotation({type: 'bookmark'});

    delete withoutCollection['collectionId'];

    await assertFails(addAnnotation(dbFor(ALICE), ALICE, withoutCollection));
  });

  it('requires both timestamps', async () => {
    const db = dbFor(ALICE);
    const withoutCreated = annotation();
    const withoutUpdated = annotation();

    delete withoutCreated['createdAt'];
    delete withoutUpdated['updatedAt'];

    await assertFails(addAnnotation(db, ALICE, withoutCreated));
    await assertFails(addAnnotation(db, ALICE, withoutUpdated));
  });

  it('accepts a note at the maximum length', async () => {
    await assertSucceeds(addAnnotation(dbFor(ALICE), ALICE, annotation({type: 'note', text: 'x'.repeat(2000)})));
  });

  it("only lets a note's words change", async () => {
    const note = doc(annotationsOf(dbFor(ALICE), ALICE), 'existing-note');

    await assertSucceeds(updateDoc(note, {text: 'New words.', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(note, {endVerse: '43003020', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(note, {text: '', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(note, {color: 'green', updatedAt: serverTimestamp()}));
  });

  it("only lets a highlight's color and verses change, within its chapter", async () => {
    const annotations = annotationsOf(dbFor(ALICE), ALICE);
    const highlight = doc(annotations, 'existing');

    await assertSucceeds(updateDoc(highlight, {color: 'purple', updatedAt: serverTimestamp()}));
    await assertSucceeds(updateDoc(highlight, {endVerse: '43003017', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(highlight, {color: 'red', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(highlight, {endVerse: '43004001', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(highlight, {startVerse: '43003019', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(highlight, {type: 'bookmark', color: null, updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(highlight, {color: 'green'}));
    // One saved before colors gets its first one.
    await assertSucceeds(
      updateDoc(doc(annotations, 'legacy-highlight'), {color: 'blue', updatedAt: serverTimestamp()}),
    );
    await assertFails(updateDoc(doc(annotations, 'existing-bookmark'), {color: 'blue', updatedAt: serverTimestamp()}));
  });

  it("never lets one user recolor another user's highlight", async () => {
    await assertFails(
      updateDoc(doc(annotationsOf(dbFor(BOB), ALICE), 'existing'), {color: 'green', updatedAt: serverTimestamp()}),
    );
  });
});

describe('annotation limits', () => {
  it("counts each one on the owner's record, in the same write", async () => {
    const db = dbFor(ALICE);

    await assertFails(setDoc(doc(annotationsOf(db, ALICE)), annotation()));
    await assertSucceeds(addAnnotation(db, ALICE, annotation()));
  });

  it('refuses one past the limit', async () => {
    await assertFails(addAnnotation(dbFor(BOB), BOB, annotation()));
  });

  it('only lowers the count when the annotation it names is deleted in the same write', async () => {
    const db = dbFor(ALICE);
    const added = doc(annotationsOf(db, ALICE), 'added');

    await assertSucceeds(createCounted(added, annotation(), 'annotationCount'));
    // Lowering the count without deleting, or naming one that stays.
    await assertFails(setDoc(doc(db, 'users', ALICE), {annotationCount: 0}, {merge: true}));
    await assertFails(
      setDoc(doc(db, 'users', ALICE), {annotationCount: 0, annotationChange: 'existing'}, {merge: true}),
    );
    // Deleting without lowering the count.
    await assertFails(deleteDoc(added));
    await assertSucceeds(deleteCounted(added, 'annotationCount', 'annotationChange'));
  });

  it('lets annotations from before counts be deleted without one', async () => {
    await assertSucceeds(deleteDoc(doc(annotationsOf(dbFor(ALICE), ALICE), 'existing')));
  });
});

describe('user settings', () => {
  it('lets a user save and read their translation', async () => {
    const settings = doc(dbFor(ALICE), 'users', ALICE);

    await assertSucceeds(setDoc(settings, {translationId: 'kjv'}));
    await assertSucceeds(getDoc(settings));
  });

  it('rejects an unknown translation or extra fields', async () => {
    const settings = doc(dbFor(ALICE), 'users', ALICE);

    await assertFails(setDoc(settings, {translationId: 'not-a-translation'}));
    await assertFails(setDoc(settings, {translationId: 'kjv', isAdmin: true}));
  });

  it('lets a user hide the sample board and show it again', async () => {
    const settings = doc(dbFor(ALICE), 'users', ALICE);

    await assertSucceeds(setDoc(settings, {isSampleBoardHidden: true}, {merge: true}));
    await assertSucceeds(setDoc(settings, {isSampleBoardHidden: false}, {merge: true}));
    await assertFails(setDoc(settings, {isSampleBoardHidden: 'yes'}, {merge: true}));
    await assertFails(setDoc(doc(dbFor(BOB), 'users', ALICE), {isSampleBoardHidden: true}, {merge: true}));
  });

  it('remembers the last privacy policy change a user has seen, by its date', async () => {
    const settings = doc(dbFor(ALICE), 'users', ALICE);

    await assertSucceeds(setDoc(settings, {policyChangeSeen: '2026-12-28'}, {merge: true}));
    await assertFails(setDoc(settings, {policyChangeSeen: 'yes, all of 2026-12-28'}, {merge: true}));
    await assertFails(setDoc(settings, {policyChangeSeen: 20261228}, {merge: true}));
    await assertFails(setDoc(doc(dbFor(BOB), 'users', ALICE), {policyChangeSeen: '2026-12-28'}, {merge: true}));
  });

  it("records when the account was first seen, once, as the server's time", async () => {
    const record = doc(dbFor(ALICE), 'users', ALICE);

    await assertFails(setDoc(record, {createdAt: new Date(0)}));
    await assertSucceeds(setDoc(record, {createdAt: serverTimestamp()}));
    await assertSucceeds(setDoc(record, {translationId: 'kjv'}, {merge: true}));
    await assertFails(updateDoc(record, {createdAt: serverTimestamp()}));
    await assertFails(updateDoc(record, {createdAt: new Date(0)}));
    // Saving settings without merging would erase it.
    await assertFails(setDoc(record, {translationId: 'bsb'}));
  });

  it('lets an existing record gain a first-seen time, but not a backdated one', async () => {
    const record = doc(dbFor(ALICE), 'users', ALICE);

    await assertSucceeds(setDoc(record, {translationId: 'kjv'}));
    await assertFails(updateDoc(record, {createdAt: new Date(0)}));
    await assertSucceeds(updateDoc(record, {createdAt: serverTimestamp()}));
  });

  it('keeps them private', async () => {
    await assertFails(getDoc(doc(dbFor(BOB), 'users', ALICE)));
    await assertFails(setDoc(doc(dbFor(BOB), 'users', ALICE), {translationId: 'kjv'}));
    await assertFails(setDoc(doc(dbFor(ALICE, false), 'users', ALICE), {translationId: 'kjv'}));
    await assertSucceeds(setDoc(doc(dbFor(MALLORY), 'users', MALLORY), {translationId: 'kjv'}));
  });
});
