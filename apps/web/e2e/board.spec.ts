import type {Locator, Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {savedPlacement} from '../../../scripts/emulator-admin.ts';
import {signInAsNewUser} from './support/auth';

const NOTE = 'David was a shepherd before he was a king.';
const NOTE_ITEM = `Text: ${NOTE}`;
const VERSE_ITEM = 'Verse: Psalm 23:1–3';

/** Signs in as someone new and opens a new, empty board. */
async function openNewBoard(page: Page, title: string) {
  await signInAsNewUser(page);
  await page.goto('/boards');
  await page.getByRole('button', {name: 'Start a board'}).click();
  await page.getByRole('dialog').getByLabel('Title').fill(title);
  await page.getByRole('dialog').getByRole('button', {name: 'Create board'}).click();
  await page.getByRole('link', {name: 'Open it'}).click();
  await expect(page.getByRole('heading', {name: title, level: 1})).toBeVisible();
}

async function addItem(page: Page, kind: 'Text' | 'Verse') {
  await page.getByRole('banner').getByRole('button', {name: 'Add item'}).click();
  await page.getByRole('menuitem', {name: new RegExp(`^${kind}`)}).click();
}

async function addTag(dialog: Locator, tag: string) {
  await dialog.getByLabel('Tags').fill(tag);
  await dialog.getByLabel('Tags').press('Enter');
}

function item(page: Page, name: string) {
  return page.getByRole('article', {name});
}

/** Where an item sits and how large it is, in board pixels, from its style. */
async function placementOf(locator: Locator) {
  return locator.evaluate((element) => {
    const {left, top, width, height} = (element as HTMLElement).style;

    return {x: parseFloat(left), y: parseFloat(top), w: parseFloat(width), h: parseFloat(height)};
  });
}

test('signed out, a board offers sign-in', async ({page}) => {
  await page.goto('/boards/some-board');

  await expect(page.getByText('Sign in to see your boards.')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Sign in'})).toBeVisible();
});

test('a board that is not there, or not yours, says so', async ({page}) => {
  await signInAsNewUser(page);
  await page.goto('/boards/not-a-board');

  await expect(page.getByRole('heading', {name: 'This board could not be found'})).toBeVisible();
  await page.getByRole('link', {name: 'Back to all boards'}).click();
  await expect(page).toHaveURL(/\/boards$/);
});

test('text and verses can be added, tagged, edited, found and deleted', async ({page}) => {
  await openNewBoard(page, 'Psalm 23 study');
  await expect(page.getByRole('heading', {name: 'This board is empty'})).toBeVisible();

  await addItem(page, 'Text');
  const textForm = page.getByRole('dialog', {name: 'Add text'});

  await expect(textForm.getByRole('button', {name: 'Add to board'})).toBeDisabled();
  await textForm.getByLabel('Text', {exact: true}).fill(NOTE);
  await textForm.getByRole('radio', {name: 'Green'}).click();
  await addTag(textForm, '#David ');
  await addTag(textForm, 'notes');
  await expect(textForm.getByText('david', {exact: true})).toBeVisible();
  await textForm.getByRole('button', {name: 'Add to board'}).click();
  await expect(textForm).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Added the text. Drag it where you like.');
  await expect(item(page, NOTE_ITEM)).toBeVisible();
  await expect(page.getByRole('heading', {name: 'This board is empty'})).toBeHidden();

  await addItem(page, 'Verse');
  const verseForm = page.getByRole('dialog', {name: 'Add a verse'});

  await verseForm.getByLabel('Reference').fill('Psalm 23:6-24:1');
  await expect(verseForm).toContainText('A verse item holds verses from one chapter.');
  await verseForm.getByLabel('Reference').fill('Psalm 23:1-3');
  await expect(verseForm).toContainText('The LORD is my shepherd');
  // The board's tags are offered.
  await verseForm.getByRole('button', {name: 'Add the tag notes'}).click();
  await addTag(verseForm, 'shepherd');
  await verseForm.getByRole('button', {name: 'Add to board'}).click();
  await expect(verseForm).toBeHidden();
  await expect(item(page, VERSE_ITEM)).toContainText('The LORD is my shepherd');

  // The verse follows the translation chosen for the board.
  await page.getByRole('combobox', {name: 'Translation'}).selectOption('KJV');
  await expect(item(page, VERSE_ITEM)).toContainText('He maketh me to lie down in green pastures');
  await expect(item(page, VERSE_ITEM)).toContainText('KJV');

  // Editing changes the item and its tags. The verse was added over the note, so reach the note by its handle.
  await item(page, NOTE_ITEM).getByRole('button', {name: /^Move/}).focus();
  await page
    .getByRole('toolbar', {name: `Actions for ${NOTE_ITEM}`})
    .getByRole('button', {name: 'Edit and tag'})
    .click();
  const editForm = page.getByRole('dialog', {name: 'Edit text'});

  await editForm.getByLabel('Text', {exact: true}).fill(`${NOTE}\nNotice the shift in verse 4.`);
  await editForm.getByRole('button', {name: 'Remove the tag notes'}).click();
  await editForm.getByRole('button', {name: 'Save'}).click();
  await expect(editForm).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Saved.');

  // Search looks at tags, text and references, and a result selects its item.
  const search = page.getByRole('searchbox', {name: 'Search this board'});

  await search.fill('notes');
  await expect(page.getByRole('region', {name: 'Search results'}).getByRole('status')).toHaveText('1 item');
  await page.getByRole('button', {name: /^Verse Psalm 23:1–3/}).click();
  await expect(page.getByRole('toolbar', {name: `Actions for ${VERSE_ITEM}`})).toBeVisible();

  await search.fill('shift in verse');
  await expect(page.getByRole('button', {name: /^Text David was a shepherd/})).toBeVisible();
  await search.fill('psalm 23');
  await expect(page.getByRole('button', {name: /^Verse Psalm 23:1–3/})).toBeVisible();
  await search.fill('manna');
  await expect(page.getByText('Nothing on this board matches “manna”.')).toBeVisible();
  await search.press('Escape');
  await expect(search).toHaveValue('');

  // What was saved is still there after a reload.
  await page.reload();
  await expect(item(page, NOTE_ITEM)).toContainText('Notice the shift in verse 4.');
  await expect(item(page, VERSE_ITEM)).toBeVisible();

  await item(page, VERSE_ITEM).click();
  await page
    .getByRole('toolbar', {name: `Actions for ${VERSE_ITEM}`})
    .getByRole('button', {name: 'Delete'})
    .click();
  const question = page.getByRole('dialog', {name: 'Delete this verse?'});

  await expect(question).toContainText('Psalm 23:1–3 is removed from the board. This cannot be undone.');
  await question.getByRole('button', {name: 'Delete'}).click();
  await expect(question).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Deleted.');
  await expect(item(page, VERSE_ITEM)).toHaveCount(0);

  // The card counts what is left, and draws it.
  await page.getByRole('link', {name: 'Back to all boards'}).click();
  const card = page.getByRole('article').filter({hasText: 'Psalm 23 study'});

  await expect(card).toContainText('1 item · Edited today');
  await expect(card.locator('[aria-hidden="true"] span')).toHaveCount(1);
});

test('items move and resize by dragging or from the keyboard, and stay where they are put', async ({page}) => {
  await openNewBoard(page, 'Sermon notes');
  await addItem(page, 'Text');
  await page.getByRole('dialog').getByLabel('Text', {exact: true}).fill(NOTE);
  await page.getByRole('dialog').getByRole('button', {name: 'Add to board'}).click();

  const note = item(page, NOTE_ITEM);
  const start = await placementOf(note);

  // Tab reaches the item's handle; the arrow keys move it, and with Shift resize it.
  await page
    .getByRole('button', {name: `Move ${NOTE_ITEM}. Arrow keys move it, Shift and arrow keys resize it.`})
    .focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => placementOf(note)).toEqual({x: start.x + 32, y: start.y + 16, w: start.w + 16, h: start.h});

  // Dragging the item moves it by as much as the pointer, at full size.
  const box = await note.boundingBox();

  if (!box) {
    throw new Error('The note is not on screen.');
  }

  await page.mouse.move(box.x + 40, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 110, {steps: 5});
  await page.mouse.up();
  await expect.poll(() => placementOf(note)).toEqual({x: start.x + 132, y: start.y + 66, w: start.w + 16, h: start.h});

  // Its corner handle resizes it.
  const handle = await page.getByRole('button', {name: `Resize ${NOTE_ITEM}`}).boundingBox();

  if (!handle) {
    throw new Error('The resize handle is not on screen.');
  }

  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 60, handle.y + handle.height / 2 + 40, {steps: 5});
  await page.mouse.up();
  await expect
    .poll(() => placementOf(note))
    .toEqual({x: start.x + 132, y: start.y + 66, w: start.w + 76, h: start.h + 40});

  const moved = await placementOf(note);
  const boardId = new URL(page.url()).pathname.split('/').at(-1) ?? '';
  const itemId = (await note.getAttribute('data-item')) ?? '';

  // It saves in the background, and is still there after a reload.
  await expect.poll(() => savedPlacement(boardId, itemId)).toEqual(moved);
  await page.reload();
  expect(await placementOf(item(page, NOTE_ITEM))).toEqual(moved);
});

test('the board pans by dragging empty space and zooms with its buttons', async ({page}) => {
  await openNewBoard(page, 'Advent');
  await addItem(page, 'Text');
  await page.getByRole('dialog').getByLabel('Text', {exact: true}).fill(NOTE);
  await page.getByRole('dialog').getByRole('button', {name: 'Add to board'}).click();

  const note = item(page, NOTE_ITEM);
  const placed = await placementOf(note);
  const before = await note.boundingBox();
  const board = await page.getByRole('region', {name: /^Board/}).boundingBox();

  if (!before || !board) {
    throw new Error('The board is not on screen.');
  }

  await page.mouse.move(board.x + 30, board.y + 30);
  await page.mouse.down();
  await page.mouse.move(board.x + 130, board.y + 80, {steps: 5});
  await page.mouse.up();
  await expect.poll(async () => (await note.boundingBox())?.x).toBeCloseTo(before.x + 100, 0);
  // Panning moves the view, not the item.
  expect(await placementOf(note)).toEqual(placed);

  await page.getByRole('button', {name: 'Zoom in'}).click();
  await expect(page.getByRole('button', {name: 'Zoom 125%. Reset to 100%'})).toBeVisible();
  await page.getByRole('button', {name: 'Zoom 125%. Reset to 100%'}).click();
  await expect(page.getByRole('button', {name: 'Zoom 100%. Reset to 100%'})).toBeVisible();
  await page.getByRole('button', {name: 'Zoom out'}).click();
  await expect(page.getByRole('button', {name: 'Zoom 80%. Reset to 100%'})).toBeVisible();
  await page.getByRole('button', {name: 'Show every item'}).click();
  await expect(page.getByRole('button', {name: 'Zoom 150%. Reset to 100%'})).toBeVisible();
});
