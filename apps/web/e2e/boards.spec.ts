import type {Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {uidOf, updateUserRecord} from '../../../scripts/emulator-admin.ts';
import {FUNCTION_RESULT_TIMEOUT_MS} from './support/functions';
import {signInAsNewUser} from './support/auth';

/** The cards of the user's own boards. The sample board's card comes after them. */
function cards(page: Page) {
  return page.getByRole('article').filter({hasNotText: 'Sample'});
}

/** Names a board in the open New board or Rename dialog and saves it. */
async function nameBoard(page: Page, title: string, save: string) {
  const dialog = page.getByRole('dialog');

  await dialog.getByLabel('Title').fill(title);
  await dialog.getByRole('button', {name: save}).click();
  await expect(dialog).toBeHidden();
}

async function chooseAction(page: Page, board: string, action: string) {
  await page.getByRole('button', {name: `Actions for ${board}`}).click();
  await page.getByRole('menuitem', {name: action}).click();
}

test('signed out, Boards is in the app bar and offers sign-in', async ({page}) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', {name: 'Boards'}).click();

  await expect(page.getByRole('link', {name: 'Sign in to make boards'})).toBeVisible();
});

test('a board can be created, renamed and deleted', async ({page}) => {
  await signInAsNewUser(page);
  await page.getByRole('banner').getByRole('link', {name: 'Boards'}).click();

  await expect(page.getByRole('heading', {name: 'No boards yet'})).toBeVisible();
  await page.getByRole('button', {name: 'Start a board'}).click();
  await expect(page.getByRole('dialog').getByRole('button', {name: 'Create board'})).toBeDisabled();
  await nameBoard(page, '  Psalm   23 study ', 'Create board');

  await expect(page.getByRole('status')).toHaveText('Created Psalm 23 study. Open it');
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page).getByRole('link', {name: 'Psalm 23 study'})).toBeVisible();
  await expect(cards(page)).toContainText('0 items · Edited today');

  await page.getByRole('button', {name: 'New board'}).click();
  await nameBoard(page, 'Advent with the kids', 'Create board');
  // The most recently edited comes first.
  await expect(cards(page).getByRole('link')).toHaveText(['Advent with the kids', 'Psalm 23 study']);

  await chooseAction(page, 'Psalm 23 study', 'Rename');
  await expect(page.getByRole('dialog', {name: 'Rename Psalm 23 study'})).toBeVisible();
  // Unchanged, there is nothing to save.
  await expect(page.getByRole('dialog').getByRole('button', {name: 'Save'})).toBeDisabled();
  await nameBoard(page, 'Psalm 23', 'Save');
  await expect(page.getByRole('status')).toHaveText('Renamed to Psalm 23.');
  await expect(cards(page).getByRole('link')).toHaveText(['Psalm 23', 'Advent with the kids']);

  await chooseAction(page, 'Advent with the kids', 'Delete board');
  const question = page.getByRole('dialog', {name: 'Delete Advent with the kids?'});

  await expect(question).toContainText('This board has nothing on it.');
  await question.getByRole('button', {name: 'Delete board'}).click();
  await expect(question).toBeHidden({timeout: FUNCTION_RESULT_TIMEOUT_MS});
  await expect(page.getByRole('status')).toHaveText('Deleted Advent with the kids.');
  await expect(cards(page).getByRole('link')).toHaveText(['Psalm 23']);

  // The boards are kept, not just shown.
  await page.reload();
  await expect(cards(page).getByRole('link')).toHaveText(['Psalm 23']);
});

test('at 100 boards, a new one is refused and the dialog says why', async ({page}) => {
  const user = await signInAsNewUser(page);

  await updateUserRecord(await uidOf(user.email), {boardCount: 100});
  await page.goto('/boards');
  await page.getByRole('button', {name: 'Start a board'}).click();

  const dialog = page.getByRole('dialog', {name: 'New board'});

  await dialog.getByLabel('Title').fill('Sermon notes');
  await dialog.getByRole('button', {name: 'Create board'}).click();
  await expect(dialog.getByRole('status')).toHaveText(
    'You have 100 boards, the most one account can keep. Delete one you no longer need to start another.',
  );
  await expect(dialog.getByRole('button', {name: 'Create board'})).toBeDisabled();
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('Boards is in the phone menu, signed in or not', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: 'Open menu'}).click();
    await page.getByRole('dialog', {name: 'Bible Center'}).getByRole('link', {name: 'Boards'}).click();

    await expect(page).toHaveURL(/\/boards$/);
    await expect(page.getByRole('heading', {name: 'Boards', level: 1})).toBeVisible();
  });
});
