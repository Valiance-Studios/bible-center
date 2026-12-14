import type {Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {FUNCTION_RESULT_TIMEOUT_MS} from './support/functions';
import {signInAsNewUser} from './support/auth';

/** Opens a chapter in the reader and waits until it can be annotated. */
async function openChapter(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('button', {name: 'Account menu'})).toBeVisible();
  await expect(page.locator('#v1')).toBeVisible();
}

/** Opens the bookmark popover for one verse, which must not be selected yet. */
async function openBookmarks(page: Page, verse: number) {
  await page.locator(`#v${verse}`).click();
  await page.getByRole('button', {name: /^Bookmark(ed)?$/}).click();
}

function choice(page: Page, name: string) {
  return page.getByRole('checkbox', {name: new RegExp(`^${name}`)});
}

/** Adds a collection in the open popover, which checks it. */
async function addCollection(page: Page, name: string) {
  await page.getByRole('button', {name: 'New collection'}).click();
  await page.getByRole('textbox', {name: 'New collection name'}).fill(name);
  await page.getByRole('button', {name: 'Add', exact: true}).click();
}

async function save(page: Page) {
  await page.getByRole('button', {name: 'Save', exact: true}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

function references(page: Page) {
  return page.getByRole('article').getByRole('link');
}

test('a first bookmark makes Bookmarks, and a verse can be in several collections', async ({page}) => {
  await signInAsNewUser(page);
  await openChapter(page, '/read/psalms/23');

  await openBookmarks(page, 3);
  const popover = page.getByRole('dialog', {name: 'Save Psalm 23:3 to'});

  // Nothing is checked, so there is nothing to save yet.
  await expect(choice(page, 'Bookmarks')).not.toBeChecked();
  await expect(page.getByRole('button', {name: 'Save', exact: true})).toBeDisabled();
  await choice(page, 'Bookmarks').check();
  await addCollection(page, '  Shepherd   psalms ');
  await expect(choice(page, 'Shepherd psalms')).toBeChecked();
  await save(page);

  await expect(page.locator('#v3').getByRole('img', {name: 'Bookmarked'})).toBeVisible();
  await page.locator('#v3').click();
  await expect(page.getByText('Psalm 23:3 is bookmarked in Bookmarks and Shepherd psalms.')).toBeVisible();

  // The boxes show where it is saved, with each collection's count.
  await page.getByRole('button', {name: 'Bookmarked', exact: true}).click();
  await expect(popover).toBeVisible();
  await expect(choice(page, 'Bookmarks')).toBeChecked();
  await expect(choice(page, 'Shepherd psalms 1')).toBeChecked();

  // Taking it out of one collection keeps it in the other.
  await choice(page, 'Bookmarks').uncheck();
  await save(page);
  await page.locator('#v3').click();
  await expect(page.getByText('Psalm 23:3 is bookmarked in Shepherd psalms.')).toBeVisible();

  // With every box unchecked, Save becomes Remove bookmark.
  await page.getByRole('button', {name: 'Bookmarked', exact: true}).click();
  await choice(page, 'Shepherd psalms').uncheck();
  await page.getByRole('button', {name: 'Remove bookmark'}).click();
  await expect(page.getByRole('img', {name: 'Bookmarked'})).toHaveCount(0);
});

test('My verses picks, renames, makes and deletes collections', async ({page}) => {
  await signInAsNewUser(page);
  await openChapter(page, '/read/psalms/23');
  await openBookmarks(page, 1);
  await choice(page, 'Bookmarks').check();
  await addCollection(page, 'Comfort');
  await save(page);
  await openBookmarks(page, 4);
  await choice(page, 'Comfort').check();
  await save(page);

  await page.goto('/my-verses');

  // In All, a verse in two collections is listed twice, each naming its collection.
  await expect(references(page)).toHaveText(['Psalm 23:4', 'Psalm 23:1', 'Psalm 23:1']);
  await expect(page.getByText('Bookmark in Comfort')).toHaveCount(2);
  await expect(page.getByText('Bookmark in Bookmarks')).toHaveCount(1);

  await page.getByRole('button', {name: 'Bookmarks', exact: true}).click();
  const picker = page.getByLabel('Collection');

  await expect(picker.locator('option')).toHaveText(['Bookmarks (1)', 'Comfort (2)']);
  await picker.selectOption({label: 'Comfort (2)'});
  await expect(page).toHaveURL(/show=bookmark&collection=/);
  await expect(references(page)).toHaveText(['Psalm 23:4', 'Psalm 23:1']);
  await expect(page.getByRole('button', {name: 'Remove from Comfort, Psalm 23:4'})).toBeVisible();

  // The collection is kept in the URL.
  await page.reload();
  await expect(picker.locator('option:checked')).toHaveText('Comfort (2)');

  await page.getByRole('button', {name: 'Rename'}).click();
  await page.getByLabel('Rename').fill('Hard days');
  await page.getByRole('button', {name: 'Save name'}).click();
  await expect(picker.locator('option:checked')).toHaveText('Hard days (2)');

  await page.getByRole('button', {name: 'New collection'}).click();
  await page.getByLabel('New collection').fill('Prayer list');
  await page.getByRole('button', {name: 'Create'}).click();
  await expect(picker.locator('option:checked')).toHaveText('Prayer list (0)');
  await expect(page.getByText('Nothing in Prayer list yet.', {exact: false})).toBeVisible();

  await picker.selectOption({label: 'Hard days (2)'});
  await page.getByRole('button', {name: 'Delete Hard days'}).click();
  const dialog = page.getByRole('dialog', {name: 'Delete Hard days?'});

  await expect(dialog).toContainText(
    'This deletes the collection and the 2 bookmarks in it. Verses you also saved to other collections stay in those.',
  );
  await dialog.getByRole('button', {name: 'Delete collection'}).click();
  await expect(page.getByRole('status')).toHaveText('Deleted Hard days and its 2 bookmarks.', {
    timeout: FUNCTION_RESULT_TIMEOUT_MS,
  });
  await expect(picker.locator('option')).toHaveText(['Bookmarks (1)', 'Prayer list (0)']);
  await expect(references(page)).toHaveText(['Psalm 23:1']);

  // Psalm 23:1 stays in the reader, in Bookmarks; Psalm 23:4 was only in the deleted collection.
  await page.getByRole('link', {name: 'Psalm 23:1'}).click();
  await expect(page.locator('#v1').getByRole('img', {name: 'Bookmarked'})).toBeVisible();
  await expect(page.locator('#v4').getByRole('img', {name: 'Bookmarked'})).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('collections are chosen in a sheet, and changed from a menu', async ({page}) => {
    await signInAsNewUser(page);
    await openChapter(page, '/read/psalms/23');

    await openBookmarks(page, 3);
    await expect(page.getByRole('dialog', {name: 'Save Psalm 23:3 to'})).toBeVisible();
    await choice(page, 'Bookmarks').check();
    await save(page);
    await expect(page.locator('#v3').getByRole('img', {name: 'Bookmarked'})).toBeVisible();

    await page.goto('/my-verses?show=bookmark');
    await page.getByRole('button', {name: 'Collection actions'}).click();
    await expect(page.getByRole('menuitem', {name: 'Rename Bookmarks'})).toBeVisible();
    await expect(page.getByRole('menuitem', {name: 'Delete Bookmarks'})).toBeVisible();
    await page.getByRole('menuitem', {name: 'New collection'}).click();
    await expect(page.getByLabel('New collection')).toBeFocused();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
