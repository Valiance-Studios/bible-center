import type {Firestore} from 'firebase/firestore';

import {describe, it} from 'vite-plus/test';
import {assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {ALICE, BOB, dbFor, MALLORY, NEWT, useRulesTestEnvironment} from './support';

const GIGABYTE = 1024 * 1024 * 1024;
const MEGABYTE = 1024 * 1024;

/** Where an item sits on the board. */
const PLACED = {x: 40, y: 60, w: 320, h: 220, z: 1};

function boardsOf(db: Firestore) {
  return collection(db, 'boards');
}

function itemsOf(db: Firestore, boardId: string) {
  return collection(db, 'boards', boardId, 'items');
}

/** A valid new board for `uid`. */
function newBoard(uid: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ownerId: uid,
    title: 'Psalm 23 study',
    itemCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

/** A valid new item of each kind, on the board unless placed in a carousel. */
function newItem(content: Record<string, unknown>, place: Record<string, unknown> = PLACED): Record<string, unknown> {
  return {tags: [], createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...place, ...content};
}

const TEXT = {kind: 'text', text: 'Notice the shift from He to You.', color: 'yellow'};
const VERSE = {kind: 'verse', startVerse: '19023001', endVerse: '19023003'};
const VIDEO = {kind: 'video', provider: 'youtube', videoId: 'dQw4w9WgXcQ', caption: 'A sung setting'};
const CAROUSEL = {kind: 'carousel', title: 'Quiet waters'};
const LINK = {kind: 'boardLink', linkedBoardId: 'kids'};

function photo(bytes: number, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {kind: 'photo', bytes, contentType: 'image/jpeg', alt: 'Sheep on a hillside', ...overrides};
}

/** Adds a board the way the app does, counting it on the owner's record. */
function addBoard(db: Firestore, uid: string, id: string, data = newBoard(uid)) {
  const batch = writeBatch(db);

  batch.set(doc(boardsOf(db), id), data);
  batch.set(doc(db, 'users', uid), {boardCount: increment(1)}, {merge: true});

  return batch.commit();
}

/**
 * Adds an item the way the app does: counting it on its board, naming it, and for a photo reserving its size on the
 * owner's record, naming it, all in one write. `reserve` overrides the size reserved.
 */
function addItem(
  db: Firestore,
  uid: string,
  boardId: string,
  itemId: string,
  data: Record<string, unknown>,
  reserve?: number,
) {
  const batch = writeBatch(db);

  batch.set(doc(itemsOf(db, boardId), itemId), data);
  batch.update(doc(boardsOf(db), boardId), {itemCount: increment(1), itemChange: itemId, updatedAt: serverTimestamp()});

  if (data.kind === 'photo') {
    batch.set(
      doc(db, 'users', uid),
      {photoBytes: increment(reserve ?? (data.bytes as number)), photoChange: `${boardId}/${itemId}`},
      {merge: true},
    );
  }

  return batch.commit();
}

/** Deletes an item the way the app does, taking it off its board's count and freeing a photo's size. */
function removeItem(db: Firestore, uid: string, boardId: string, itemId: string, bytes = 0) {
  const batch = writeBatch(db);

  batch.delete(doc(itemsOf(db, boardId), itemId));
  batch.update(doc(boardsOf(db), boardId), {
    itemCount: increment(-1),
    itemChange: itemId,
    updatedAt: serverTimestamp(),
  });

  if (bytes > 0) {
    batch.set(
      doc(db, 'users', uid),
      {photoBytes: increment(-bytes), photoChange: `${boardId}/${itemId}`},
      {merge: true},
    );
  }

  return batch.commit();
}

useRulesTestEnvironment(async (db) => {
  await setDoc(doc(db, 'users', ALICE), {boardCount: 3, photoBytes: 2 * MEGABYTE});
  await setDoc(doc(db, 'boards', 'psalm'), {...newBoard(ALICE), itemCount: 4});
  await setDoc(doc(db, 'boards', 'kids'), newBoard(ALICE, {title: 'Advent with the kids'}));
  // A link to a board since deleted.
  await setDoc(doc(db, 'boards', 'psalm', 'items', 'gone'), newItem({...LINK, linkedBoardId: 'deleted'}));
  await setDoc(doc(db, 'boards', 'psalm', 'items', 'note'), newItem(TEXT));
  await setDoc(doc(db, 'boards', 'psalm', 'items', 'sheep'), newItem(photo(2 * MEGABYTE)));
  await setDoc(doc(db, 'boards', 'psalm', 'items', 'waters'), newItem(CAROUSEL));
  await setDoc(doc(db, 'boards', 'full'), {...newBoard(ALICE), itemCount: 500});
  await setDoc(doc(db, 'users', BOB), {boardCount: 100, photoBytes: GIGABYTE - MEGABYTE});
  await setDoc(doc(db, 'boards', 'bobs'), newBoard(BOB));
  await setDoc(doc(db, 'boards', 'newts'), newBoard(NEWT));
  await setDoc(doc(db, 'blockedUsers', NEWT), {email: 'newt@example.com'});
});

describe('boards', () => {
  it('lets a member make, list and rename their own', async () => {
    const db = dbFor(ALICE);

    await assertSucceeds(addBoard(db, ALICE, 'advent'));
    await assertSucceeds(getDocs(query(boardsOf(db), where('ownerId', '==', ALICE))));
    await assertSucceeds(updateDoc(doc(boardsOf(db), 'psalm'), {title: 'Shepherd', updatedAt: serverTimestamp()}));
  });

  it("never lets one user reach another user's", async () => {
    const db = dbFor(MALLORY);

    await assertFails(getDoc(doc(boardsOf(db), 'psalm')));
    await assertFails(getDocs(query(boardsOf(db), where('ownerId', '==', ALICE))));
    await assertFails(getDocs(boardsOf(db)));
    await assertFails(updateDoc(doc(boardsOf(db), 'psalm'), {title: 'Mine', updatedAt: serverTimestamp()}));
    await assertFails(addBoard(db, MALLORY, 'theirs', newBoard(ALICE)));
    await assertFails(getDocs(itemsOf(db, 'psalm')));
    await assertFails(addItem(db, MALLORY, 'psalm', 'mine', newItem(TEXT)));
  });

  it('counts each board, up to 100', async () => {
    const db = dbFor(ALICE);
    const batch = writeBatch(db);

    batch.set(doc(boardsOf(db), 'uncounted'), newBoard(ALICE));
    await assertFails(batch.commit());
    await assertFails(addBoard(dbFor(BOB), BOB, 'onemore'));
  });

  it('starts a board empty and checks its title', async () => {
    const db = dbFor(ALICE);

    await assertFails(addBoard(db, ALICE, 'counted', newBoard(ALICE, {itemCount: 3})));
    await assertFails(addBoard(db, ALICE, 'untitled', newBoard(ALICE, {title: ' '})));
    await assertFails(addBoard(db, ALICE, 'long', newBoard(ALICE, {title: 'x'.repeat(81)})));
  });

  it('leaves deleting a board, and lowering the board count, to deleteBoard', async () => {
    const db = dbFor(ALICE);

    await assertFails(deleteDoc(doc(boardsOf(db), 'psalm')));
    await assertFails(updateDoc(doc(db, 'users', ALICE), {boardCount: 1}));
    await assertFails(updateDoc(doc(boardsOf(db), 'psalm'), {ownerId: BOB, updatedAt: serverTimestamp()}));
  });
});

describe('board items', () => {
  it('lets the owner add each kind, and read them', async () => {
    const db = dbFor(ALICE);

    await assertSucceeds(addItem(db, ALICE, 'psalm', 'text', newItem({...TEXT, color: 'purple'})));
    await assertSucceeds(addItem(db, ALICE, 'psalm', 'verse', newItem(VERSE, {...PLACED, z: 2})));
    await assertSucceeds(addItem(db, ALICE, 'psalm', 'video', newItem(VIDEO)));
    await assertSucceeds(addItem(db, ALICE, 'psalm', 'carousel', newItem(CAROUSEL)));
    await assertSucceeds(addItem(db, ALICE, 'psalm', 'photo', newItem(photo(MEGABYTE, {caption: 'At dawn'}))));
    await assertSucceeds(addItem(db, ALICE, 'psalm', 'link', newItem(LINK)));
    await assertSucceeds(getDocs(itemsOf(db, 'psalm')));
  });

  it('counts each item on its board, naming it, up to 500', async () => {
    const db = dbFor(ALICE);
    const uncounted = writeBatch(db);

    uncounted.set(doc(itemsOf(db, 'psalm'), 'sneaky'), newItem(TEXT));
    await assertFails(uncounted.commit());

    const misnamed = writeBatch(db);

    misnamed.set(doc(itemsOf(db, 'psalm'), 'sneaky'), newItem(TEXT));
    misnamed.update(doc(boardsOf(db), 'psalm'), {
      itemCount: increment(1),
      itemChange: 'note',
      updatedAt: serverTimestamp(),
    });
    await assertFails(misnamed.commit());

    await assertFails(addItem(db, ALICE, 'full', 'onemore', newItem(TEXT)));
  });

  it('never lets the count move without its item', async () => {
    const db = dbFor(ALICE);

    await assertFails(
      updateDoc(doc(boardsOf(db), 'psalm'), {itemCount: 0, itemChange: 'note', updatedAt: serverTimestamp()}),
    );
    await assertFails(updateDoc(doc(boardsOf(db), 'full'), {itemCount: 0, updatedAt: serverTimestamp()}));
  });

  it('takes a deleted item off the count', async () => {
    const db = dbFor(ALICE);

    await assertFails(deleteDoc(doc(itemsOf(db, 'psalm'), 'note')));
    await assertSucceeds(removeItem(db, ALICE, 'psalm', 'note'));
  });

  it.each([
    ['an unknown kind', {...TEXT, kind: 'link'}],
    ['Bible text on a verse', {...VERSE, text: 'The LORD is my shepherd'}],
    ['a verse across chapters', {...VERSE, endVerse: '19024001'}],
    ['verses out of order', {...VERSE, startVerse: '19023004'}],
    ['a video id that could change its address', {...VIDEO, videoId: '../watch?v=1'}],
    ['a video from elsewhere', {...VIDEO, provider: 'example'}],
    ['blank text', {...TEXT, text: '   '}],
    ['text over 2,000 characters', {...TEXT, text: 'x'.repeat(2001)}],
    ['a color that is not a highlight', {...TEXT, color: 'red'}],
    ['a photo without a description', {...photo(MEGABYTE), alt: ''}],
    ['a photo over 10 MB', photo(10 * MEGABYTE + 1)],
    ['a photo of another type', photo(MEGABYTE, {contentType: 'image/svg+xml'})],
    ['an untitled carousel', {...CAROUSEL, title: ''}],
    ['a link to the board itself', {...LINK, linkedBoardId: 'psalm'}],
    ["a link to someone else's board", {...LINK, linkedBoardId: 'bobs'}],
    ['a link to a board that does not exist', {...LINK, linkedBoardId: 'missing'}],
    ['a link with a malformed board id', {...LINK, linkedBoardId: 'advent/items'}],
    ['a link with other fields', {...LINK, title: 'Advent'}],
  ])('refuses %s', async (_, content) => {
    await assertFails(addItem(dbFor(ALICE), ALICE, 'psalm', 'bad', newItem(content)));
  });

  it.each([
    ['eleven tags', {tags: Array.from({length: 11}, (_, index) => `tag${index}`)}],
    ['a capital letter', {tags: ['Rest']}],
    ['a leading #', {tags: ['#rest']}],
    ['a tag over 30 characters', {tags: ['x'.repeat(31)]}],
    ['spaces around a tag', {tags: [' rest']}],
    ['a tag that is not text', {tags: [7]}],
    ['a | in a tag', {tags: ['rest|water']}],
    ['an empty tag', {tags: ['rest', '']}],
    ['two spaces in a tag', {tags: ['quiet  waters']}],
  ])('refuses tags with %s', async (_, tags) => {
    await assertFails(addItem(dbFor(ALICE), ALICE, 'psalm', 'bad', newItem({...TEXT, ...tags})));
  });

  it('accepts ten tags', async () => {
    const tags = Array.from({length: 10}, (_, index) => `tag ${index}`);

    await assertSucceeds(addItem(dbFor(ALICE), ALICE, 'psalm', 'tagged', newItem({...TEXT, tags})));
  });

  it('keeps items on the board within bounds', async () => {
    const db = dbFor(ALICE);

    await assertFails(addItem(db, ALICE, 'psalm', 'far', newItem(TEXT, {...PLACED, x: 2000000})));
    await assertFails(addItem(db, ALICE, 'psalm', 'tiny', newItem(TEXT, {...PLACED, w: 10})));
    await assertFails(addItem(db, ALICE, 'psalm', 'unplaced', newItem(TEXT, {})));
  });

  it('puts items in carousels, but no carousel in a carousel', async () => {
    const db = dbFor(ALICE);
    const slot = {carouselId: 'waters', position: 1};

    await assertSucceeds(addItem(db, ALICE, 'psalm', 'inside', newItem(VERSE, slot)));
    await assertFails(addItem(db, ALICE, 'psalm', 'nested', newItem(CAROUSEL, slot)));
    await assertFails(addItem(db, ALICE, 'psalm', 'linked', newItem(LINK, slot)));
    await assertFails(addItem(db, ALICE, 'psalm', 'notcarousel', newItem(VERSE, {carouselId: 'note', position: 1})));
    await assertFails(addItem(db, ALICE, 'psalm', 'nowhere', newItem(VERSE, {carouselId: 'missing', position: 1})));
    await assertFails(addItem(db, ALICE, 'psalm', 'both', newItem(VERSE, {...PLACED, ...slot})));
  });

  it('lets an item move and change, but not its kind or where it belongs', async () => {
    const db = dbFor(ALICE);
    const note = doc(itemsOf(db, 'psalm'), 'note');

    await assertSucceeds(updateDoc(note, {x: 400, y: -80, z: 9, updatedAt: serverTimestamp()}));
    await assertSucceeds(
      updateDoc(note, {text: 'Changed', color: 'green', tags: ['notes'], updatedAt: serverTimestamp()}),
    );
    await assertFails(updateDoc(note, {kind: 'carousel', title: 'Now a carousel', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(note, {x: 500}));
  });

  it('lets a link to a deleted board be moved, tagged and deleted, and pointed only at the owner’s boards', async () => {
    const db = dbFor(ALICE);
    const gone = doc(itemsOf(db, 'psalm'), 'gone');

    await assertSucceeds(updateDoc(gone, {x: 400, tags: ['christmas'], updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(gone, {linkedBoardId: 'bobs', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(gone, {linkedBoardId: 'missing', updatedAt: serverTimestamp()}));
    await assertFails(updateDoc(gone, {linkedBoardId: 'psalm', updatedAt: serverTimestamp()}));
    await assertSucceeds(updateDoc(gone, {linkedBoardId: 'kids', updatedAt: serverTimestamp()}));
    await assertSucceeds(removeItem(db, ALICE, 'psalm', 'gone'));
  });

  it('marks the board edited in the same write as an item changes, as the board page does', async () => {
    const db = dbFor(ALICE);
    const batch = writeBatch(db);

    batch.update(doc(itemsOf(db, 'psalm'), 'note'), {x: 120, y: 40, w: 300, h: 200, updatedAt: serverTimestamp()});
    batch.update(doc(boardsOf(db), 'psalm'), {updatedAt: serverTimestamp()});
    await assertSucceeds(batch.commit());

    // The count cannot ride along with an edit.
    const counted = writeBatch(db);

    counted.update(doc(itemsOf(db, 'psalm'), 'note'), {x: 140, updatedAt: serverTimestamp()});
    counted.update(doc(boardsOf(db), 'psalm'), {itemCount: 5, updatedAt: serverTimestamp()});
    await assertFails(counted.commit());
  });

  it('lets a blocked account read its boards but change nothing', async () => {
    const db = dbFor(NEWT);

    await assertSucceeds(getDoc(doc(boardsOf(db), 'newts')));
    await assertFails(addBoard(db, NEWT, 'another'));
    await assertFails(addItem(db, NEWT, 'newts', 'note', newItem(TEXT)));
    await assertFails(updateDoc(doc(boardsOf(db), 'newts'), {title: 'Renamed', updatedAt: serverTimestamp()}));
  });
});

describe('photo sizes', () => {
  it('reserves each photo’s size on the owner’s record, naming it', async () => {
    const db = dbFor(ALICE);
    const unreserved = writeBatch(db);

    unreserved.set(doc(itemsOf(db, 'psalm'), 'cheap'), newItem(photo(MEGABYTE)));
    unreserved.update(doc(boardsOf(db), 'psalm'), {
      itemCount: increment(1),
      itemChange: 'cheap',
      updatedAt: serverTimestamp(),
    });
    await assertFails(unreserved.commit());

    await assertFails(addItem(db, ALICE, 'psalm', 'short', newItem(photo(MEGABYTE)), 1));
    await assertSucceeds(addItem(db, ALICE, 'psalm', 'exact', newItem(photo(MEGABYTE))));
  });

  it('keeps an account’s photos within 1 GB', async () => {
    const db = dbFor(BOB);

    await assertSucceeds(addItem(db, BOB, 'bobs', 'fits', newItem(photo(MEGABYTE))));
    await assertFails(addItem(db, BOB, 'bobs', 'over', newItem(photo(1))));
  });

  it('moves the reservation with a replaced photo, and frees it when deleted', async () => {
    const db = dbFor(ALICE);
    const sheep = doc(itemsOf(db, 'psalm'), 'sheep');

    await assertFails(updateDoc(sheep, {bytes: 3 * MEGABYTE, updatedAt: serverTimestamp()}));

    const replace = writeBatch(db);

    replace.update(sheep, {bytes: 3 * MEGABYTE, updatedAt: serverTimestamp()});
    replace.set(doc(db, 'users', ALICE), {photoBytes: increment(MEGABYTE), photoChange: 'psalm/sheep'}, {merge: true});
    await assertSucceeds(replace.commit());

    await assertFails(removeItem(db, ALICE, 'psalm', 'sheep', MEGABYTE));
    await assertSucceeds(removeItem(db, ALICE, 'psalm', 'sheep', 3 * MEGABYTE));
  });

  it('never lets the reserved size fall without its photo', async () => {
    const db = dbFor(ALICE);

    await assertFails(updateDoc(doc(db, 'users', ALICE), {photoBytes: 0}));
    await assertFails(updateDoc(doc(db, 'users', ALICE), {photoBytes: 0, photoChange: 'psalm/sheep'}));
    await assertFails(updateDoc(doc(db, 'users', ALICE), {photoBytes: -1}));
  });
});
