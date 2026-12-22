import {beforeEach, describe, expect, it} from 'vite-plus/test';
import {deleteBoard, parseDeleteBoardRequest} from '../../apps/functions/src/deleteBoard.ts';
import {db, photoBucket} from '../../apps/functions/src/firebase.ts';
import {createAccount, useCleanEmulators} from './support.ts';

useCleanEmulators();

async function exists(path: string): Promise<boolean> {
  return (await db.doc(path).get()).exists;
}

async function photoExists(path: string): Promise<boolean> {
  const [found] = await photoBucket().file(path).exists();

  return found;
}

/** A board with `notes` text items and two photos of 100 and 200 bytes, with their files. */
async function seedBoard(uid: string, boardId: string, notes: number): Promise<void> {
  const batch = db.batch();

  batch.set(db.doc(`boards/${boardId}`), {ownerId: uid, title: 'Psalm 23 study', itemCount: notes + 2});

  for (let index = 0; index < notes; index += 1) {
    batch.set(db.doc(`boards/${boardId}/items/note${index}`), {kind: 'text', text: 'A note', color: 'yellow'});
  }

  batch.set(db.doc(`boards/${boardId}/items/sheep`), {kind: 'photo', bytes: 100});
  batch.set(db.doc(`boards/${boardId}/items/water`), {kind: 'photo', bytes: 200});
  await batch.commit();
  await photoBucket().file(`boards/${boardId}/sheep`).save(Buffer.alloc(100));
  await photoBucket().file(`boards/${boardId}/water`).save(Buffer.alloc(200));
}

describe('parseDeleteBoardRequest', () => {
  it('takes a board id', () => {
    expect(parseDeleteBoardRequest({boardId: 'abc123'})).toEqual({boardId: 'abc123'});
  });

  it.each([
    ['nothing', undefined],
    ['no id', {}],
    ['an id that is not text', {boardId: 7}],
    ['a path', {boardId: '../users/x'}],
  ])('refuses %s', (_, data) => {
    expect(() => parseDeleteBoardRequest(data)).toThrow(expect.objectContaining({code: 'invalid-argument'}));
  });
});

describe('deleteBoard', () => {
  let grace: string;
  let other: string;

  beforeEach(async () => {
    await photoBucket().deleteFiles();

    grace = await createAccount('grace');
    other = await createAccount('other');

    await db.doc(`users/${grace}`).set({boardCount: 2, photoBytes: 400});
    await seedBoard(grace, 'psalm', 3);
    // Another of Grace's boards, with a photo of 100 bytes, and someone else's.
    await db.doc('boards/advent').set({ownerId: grace, title: 'Advent', itemCount: 1});
    await db.doc('boards/advent/items/star').set({kind: 'photo', bytes: 100});
    await photoBucket().file('boards/advent/star').save(Buffer.alloc(100));
    await seedBoard(other, 'theirs', 1);
  });

  it('deletes the board, its items and photos, lowering the counts', async () => {
    await expect(deleteBoard({uid: grace, verifiedEmail: null}, {boardId: 'psalm'})).resolves.toEqual({
      deletedItems: 5,
    });

    expect(await exists('boards/psalm')).toBe(false);
    expect((await db.collection('boards/psalm/items').get()).size).toBe(0);
    expect(await photoExists('boards/psalm/sheep')).toBe(false);
    expect(await photoExists('boards/psalm/water')).toBe(false);
    expect((await db.doc(`users/${grace}`).get()).data()).toEqual({boardCount: 1, photoBytes: 100});
  });

  it("keeps the owner's other boards and everyone else's", async () => {
    await deleteBoard({uid: grace, verifiedEmail: null}, {boardId: 'psalm'});

    expect(await exists('boards/advent/items/star')).toBe(true);
    expect(await photoExists('boards/advent/star')).toBe(true);
    expect(await exists('boards/theirs/items/sheep')).toBe(true);
    expect(await photoExists('boards/theirs/sheep')).toBe(true);
  });

  it('works through more items than one batch holds', async () => {
    await deleteBoard({uid: grace, verifiedEmail: null}, {boardId: 'psalm'}, 2);

    expect((await db.collection('boards/psalm/items').get()).size).toBe(0);
    expect((await db.doc(`users/${grace}`).get()).get('photoBytes')).toBe(100);
  });

  it("answers as missing for a board that is gone or someone else's", async () => {
    await expect(deleteBoard({uid: grace, verifiedEmail: null}, {boardId: 'missing'})).rejects.toMatchObject({
      code: 'not-found',
    });
    await expect(deleteBoard({uid: grace, verifiedEmail: null}, {boardId: 'theirs'})).rejects.toMatchObject({
      code: 'not-found',
    });
    expect(await exists('boards/theirs')).toBe(true);
  });
});
