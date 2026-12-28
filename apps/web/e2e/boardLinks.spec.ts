import type {Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {signInAsNewUser} from './support/auth';

const LINK_ITEM = 'Board link: Advent with the kids';

/** Starts a board from the Boards page, leaving the page there. */
async function startBoard(page: Page, title: string) {
  await page.goto('/boards');
  await page.getByRole('button', {name: /^(Start a board|New board)$/}).click();
  await page.getByRole('dialog').getByLabel('Title').fill(title);
  await page.getByRole('dialog').getByRole('button', {name: 'Create board'}).click();
  await expect(page.getByRole('status')).toContainText(`Created ${title}.`);
}

async function openBoard(page: Page, title: string) {
  await page.goto('/boards');
  await page.getByRole('article').getByRole('link', {name: title}).click();
  await expect(page.getByRole('heading', {name: title, level: 1})).toBeVisible();
}

async function openLinkForm(page: Page) {
  await page.getByRole('banner').getByRole('button', {name: 'Add item'}).click();
  await page.getByRole('menuitem', {name: /^Board link/}).click();

  return page.getByRole('dialog', {name: 'Add a board link'});
}

test('a board link opens another of your boards, is found by its title, and says when that board is deleted', async ({
  page,
}) => {
  await signInAsNewUser(page);
  await startBoard(page, 'Psalm 23 study');
  await openBoard(page, 'Psalm 23 study');

  // With no other boards, the form says so and cannot add.
  const empty = await openLinkForm(page);

  await expect(empty).toContainText('You have no other boards yet.');
  await expect(empty.getByRole('link', {name: 'Start one on the Boards page'})).toBeVisible();
  await expect(empty.getByRole('button', {name: 'Add to board'})).toBeDisabled();
  await empty.getByRole('button', {name: 'Cancel'}).click();

  await startBoard(page, 'Advent with the kids');
  await startBoard(page, 'Fruit of the Spirit');
  await openBoard(page, 'Psalm 23 study');

  // The current board is not offered, and the filter narrows the list.
  const form = await openLinkForm(page);

  await expect(form.getByRole('radio')).toHaveCount(2);
  await expect(form.getByRole('radio', {name: /Psalm 23 study/})).toHaveCount(0);
  await form.getByRole('searchbox', {name: 'Find a board'}).fill('advent');
  await expect(form.getByRole('radio')).toHaveCount(1);
  await expect(form.getByRole('button', {name: 'Add to board'})).toBeDisabled();
  await form.getByRole('radio', {name: /Advent with the kids/}).click();
  await form.getByLabel('Tags').fill('christmas');
  await form.getByLabel('Tags').press('Enter');
  await form.getByRole('button', {name: 'Add to board'}).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Added the board link. Drag it where you like.');

  const card = page.getByRole('article', {name: LINK_ITEM});

  await expect(card).toContainText('0 items · edited today');

  // Search finds it by the linked board's title.
  await page.getByRole('searchbox', {name: 'Search this board'}).fill('kids');
  await expect(page.getByRole('region', {name: 'Search results'}).getByRole('status')).toHaveText('1 item');
  await page.getByRole('button', {name: /^Board link Advent with the kids/}).click();

  // Selected, it can be opened from its tools.
  await page
    .getByRole('toolbar', {name: `Actions for ${LINK_ITEM}`})
    .getByRole('link', {name: 'Open board'})
    .click();
  await expect(page.getByRole('heading', {name: 'Advent with the kids', level: 1})).toBeVisible();

  // Once the linked board is deleted, the card says so, and the link can still be deleted.
  await page.goto('/boards');
  await page.getByRole('button', {name: 'Actions for Advent with the kids'}).click();
  await page.getByRole('menuitem', {name: 'Delete board'}).click();
  await page.getByRole('dialog').getByRole('button', {name: 'Delete board'}).click();
  await expect(page.getByRole('status')).toHaveText('Deleted Advent with the kids.');
  await openBoard(page, 'Psalm 23 study');

  const gone = page.getByRole('article', {name: 'Board link to a deleted board'});

  await expect(gone).toContainText(
    'The board this linked to was deleted. Choose another with Edit, or delete this link.',
  );
  await gone.getByRole('button', {name: /^Move/}).focus();
  await page
    .getByRole('toolbar', {name: 'Actions for Board link to a deleted board'})
    .getByRole('button', {name: 'Edit and tag'})
    .click();

  // Editing points it at another board.
  const edit = page.getByRole('dialog', {name: 'Edit board link'});

  await edit.getByRole('radio', {name: /Fruit of the Spirit/}).click();
  await edit.getByRole('button', {name: 'Save'}).click();
  await expect(edit).toBeHidden();
  await expect(page.getByRole('article', {name: 'Board link: Fruit of the Spirit'})).toBeVisible();
  await expect(gone).toHaveCount(0);

  // On a phone, its handle and all its tools fit across the screen.
  await page.setViewportSize({width: 390, height: 844});
  await page.reload();
  await page.getByRole('searchbox', {name: 'Search this board'}).fill('fruit');
  await page.getByRole('button', {name: /^Board link Fruit of the Spirit/}).click();
  const tools = page.getByRole('toolbar', {name: 'Actions for Board link: Fruit of the Spirit'});

  await expect(tools.getByRole('link')).toHaveText(['Open'], {useInnerText: true});
  await expect(tools.getByRole('button')).toHaveText(['', 'Edit', 'Front', 'Delete'], {useInnerText: true});
  const box = await tools.boundingBox();

  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);
});
