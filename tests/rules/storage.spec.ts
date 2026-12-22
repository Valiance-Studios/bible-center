import type {FirebaseStorage} from 'firebase/storage';

import {describe, it} from 'vite-plus/test';
import {assertFails, assertSucceeds} from '@firebase/rules-unit-testing';
import {doc, serverTimestamp, setDoc} from 'firebase/firestore';
import {deleteObject, getBytes, ref, uploadBytes} from 'firebase/storage';
import {ALICE, MALLORY, NEWT, storageFor, useRulesTestEnvironment} from './support';

/** A photo's item, with `bytes` reserved for its file. */
function photoItem(bytes: number): Record<string, unknown> {
  return {
    kind: 'photo',
    bytes,
    contentType: 'image/jpeg',
    alt: 'Sheep on a hillside',
    tags: [],
    x: 0,
    y: 0,
    w: 320,
    h: 260,
    z: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function upload(storage: FirebaseStorage, path: string, size: number, contentType = 'image/jpeg') {
  return uploadBytes(ref(storage, path), new Uint8Array(size), {contentType});
}

useRulesTestEnvironment(async (db) => {
  await setDoc(doc(db, 'boards', 'psalm'), {ownerId: ALICE, title: 'Psalm 23 study', itemCount: 2});
  await setDoc(doc(db, 'boards', 'psalm', 'items', 'sheep'), photoItem(1000));
  await setDoc(doc(db, 'boards', 'psalm', 'items', 'note'), {kind: 'text', text: 'A note', color: 'yellow'});
  await setDoc(doc(db, 'boards', 'newts'), {ownerId: NEWT, title: 'Newt', itemCount: 1});
  await setDoc(doc(db, 'boards', 'newts', 'items', 'photo'), photoItem(1000));
  await setDoc(doc(db, 'blockedUsers', NEWT), {email: 'newt@example.com'});
});

describe('board photos', () => {
  it('lets the owner upload a photo no larger than its reservation, then read and delete it', async () => {
    const storage = storageFor(ALICE);

    await assertSucceeds(upload(storage, 'boards/psalm/sheep', 1000));
    await assertSucceeds(getBytes(ref(storage, 'boards/psalm/sheep')));
    await assertSucceeds(deleteObject(ref(storage, 'boards/psalm/sheep')));
  });

  it('refuses a file larger than reserved, of another type, or without a photo item', async () => {
    const storage = storageFor(ALICE);

    await assertFails(upload(storage, 'boards/psalm/sheep', 1001));
    await assertFails(upload(storage, 'boards/psalm/sheep', 1000, 'image/png'));
    await assertFails(upload(storage, 'boards/psalm/note', 10));
    await assertFails(upload(storage, 'boards/psalm/missing', 10));
  });

  it("never lets one user reach another user's photos", async () => {
    await assertSucceeds(upload(storageFor(ALICE), 'boards/psalm/sheep', 1000));

    const storage = storageFor(MALLORY);

    await assertFails(getBytes(ref(storage, 'boards/psalm/sheep')));
    await assertFails(upload(storage, 'boards/psalm/sheep', 10));
    await assertFails(deleteObject(ref(storage, 'boards/psalm/sheep')));
    await assertFails(getBytes(ref(storageFor(null), 'boards/psalm/sheep')));
    await assertFails(getBytes(ref(storageFor(ALICE, false), 'boards/psalm/sheep')));
  });

  // Uploads leave out the blocked check, to keep to two Firestore reads (see storage.rules); firestore.rules refuses a
  // blocked account the photo items uploads need, which boards.spec.ts covers.
  it('lets a blocked account only replace a photo it has, within its reservation, and not delete it', async () => {
    const storage = storageFor(NEWT);

    await assertSucceeds(upload(storage, 'boards/newts/photo', 1000));
    await assertFails(upload(storage, 'boards/newts/photo', 1001));
    await assertFails(upload(storage, 'boards/newts/missing', 10));
    await assertFails(deleteObject(ref(storage, 'boards/newts/photo')));
  });

  it('holds nothing outside boards', async () => {
    await assertFails(upload(storageFor(ALICE), 'anything/else.jpg', 10));
    await assertFails(upload(storageFor(ALICE), 'boards/psalm/sheep/nested', 10));
  });
});
