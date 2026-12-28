import type {Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {signInAsNewUser} from './support/auth';

/** Counts the browser's print windows instead of opening them. */
async function countPrints(page: Page) {
  await page.addInitScript(() => {
    const counted = window as Window & {prints?: number};

    counted.prints = 0;
    window.print = () => {
      counted.prints = (counted.prints ?? 0) + 1;
    };
  });
}

function prints(page: Page) {
  return page.evaluate(() => (window as Window & {prints?: number}).prints);
}

/** The pages as they go on paper. Each has its own size in the file. */
async function printedPages(page: Page): Promise<number> {
  const file = await page.pdf({preferCSSPageSize: true});

  return file.toString('latin1').match(/\/MediaBox/g)?.length ?? 0;
}

const sheet = (page: Page) => page.locator('[data-print-sheet]');
const printBoard = (page: Page) => page.getByRole('button', {name: 'Print this board'});
const confirm = (page: Page) => page.getByRole('dialog').getByRole('button', {name: 'Print', exact: true});

test.describe('the sample board', () => {
  test.use({colorScheme: 'dark'});

  test.beforeEach(async ({page}) => {
    await countPrints(page);
    // The stills come from YouTube, which the tests do not need.
    await page.route('https://i.ytimg.com/**', (route) => route.abort());
  });

  test('prints as a picture on one page, in light colors, without the app around it', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');
    await printBoard(page).click();

    const dialog = page.getByRole('dialog', {name: 'Print this board'});

    await expect(dialog.getByRole('radio', {name: /As a picture/})).toBeChecked();
    await expect(dialog).toContainText('its text will print very small');
    await expect(dialog).toContainText('Verses print in the BSB.');
    await confirm(page).click();

    await expect.poll(() => prints(page)).toBe(1);
    await expect(dialog).toHaveCount(0);
    await expect(sheet(page)).toBeHidden();
    expect(await printedPages(page)).toBe(1);

    await page.emulateMedia({media: 'print'});
    await expect(sheet(page)).toBeVisible();
    await expect(page.getByRole('banner')).toBeHidden();
    await expect(sheet(page)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(sheet(page).getByText('Welcome!')).toHaveCSS('color', 'rgb(22, 33, 58)');
    await expect(sheet(page).getByRole('button')).toHaveCount(0);
    await expect(sheet(page)).toContainText('Psalm 23 · Berean Standard Bible');

    // The pages go once the page is in use again, and it can be printed again.
    await page.emulateMedia({media: 'screen'});
    await printBoard(page).press('Enter');
    await expect(sheet(page)).toHaveCount(0);
    await confirm(page).click();
    await expect.poll(() => prints(page)).toBe(2);
  });

  test('prints as a list, with every item in full and in order', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');
    await printBoard(page).click();
    await page.getByRole('radio', {name: /As a list/}).click();
    await confirm(page).click();
    await expect.poll(() => prints(page)).toBe(1);

    await page.emulateMedia({media: 'print'});
    await expect(sheet(page)).toContainText(/Psalm 23:1–3.*Psalm 23:4.*Psalm 23:5–6/s);
    await expect(sheet(page)).toContainText('https://vimeo.com/102927470');
    // In the carousel, but not the item it shows.
    await expect(sheet(page)).toContainText('Where do you find rest in an ordinary week?');
    await expect(sheet(page).getByRole('img', {name: /marble statue of a young shepherd/})).toHaveJSProperty(
      'naturalWidth',
      676,
    );
    expect(await printedPages(page)).toBeGreaterThan(1);
  });

  test('prints one item by itself, but not a video or a board link', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');
    await page.getByRole('button', {name: /^Move Verse: Psalm 23:1–3/}).focus();
    await page.getByRole('toolbar').getByRole('button', {name: 'Print Verse: Psalm 23:1–3'}).click();
    await expect.poll(() => prints(page)).toBe(1);

    await page.emulateMedia({media: 'print'});
    await expect(sheet(page)).toContainText('The LORD is my shepherd');
    await expect(sheet(page)).not.toContainText('Welcome!');
    expect(await printedPages(page)).toBe(1);

    await page.emulateMedia({media: 'screen'});

    for (const name of [/^Move Video/, /^Move Board link/]) {
      await page.getByRole('button', {name}).first().focus();
      await expect(page.getByRole('toolbar').getByRole('button', {name: 'Bring to front'})).toBeVisible();
      await expect(page.getByRole('toolbar').getByRole('button', {name: /^Print/})).toHaveCount(0);
    }
  });

  test('says when a photo could not be loaded, to try again or print without it', async ({page}) => {
    let isBroken = true;

    // Only the photo itself: the development server also imports its address as a script.
    await page.route(/lake-nemi.*\.webp/, (route) =>
      isBroken && route.request().resourceType() === 'fetch' ? route.abort() : route.continue(),
    );
    await page.goto('/boards/sample/psalm-23');
    await printBoard(page).click();
    await page.getByRole('radio', {name: /As a list/}).click();
    await confirm(page).click();
    await expect(page.getByRole('button', {name: 'Getting photos ready'})).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('1 photo could not be loaded.', {timeout: 15_000});
    await expect(page.getByRole('button', {name: 'Print without it'})).toBeVisible();
    expect(await prints(page)).toBe(0);

    isBroken = false;
    await page.getByRole('button', {name: 'Try again'}).click();
    await expect.poll(() => prints(page)).toBe(1);
    await expect(sheet(page).locator('img[alt]:not([alt=""])')).toHaveCount(5);
  });
});

test('an empty board has nothing to print, and a board with a note does', async ({page}) => {
  await countPrints(page);
  await signInAsNewUser(page);
  await page.goto('/boards');
  await page.getByRole('button', {name: 'Start a board'}).click();
  await page.getByRole('dialog').getByLabel('Title').fill('Fruit of the Spirit');
  await page.getByRole('dialog').getByRole('button', {name: 'Create board'}).click();
  await page.getByRole('link', {name: 'Open it'}).click();
  await expect(printBoard(page)).toBeDisabled();

  await page.getByRole('banner').getByRole('button', {name: 'Add item'}).click();
  await page.getByRole('menuitem', {name: /^Text/}).click();
  await page.getByRole('dialog').getByLabel('Text', {exact: true}).fill('Love, joy, peace');
  await page.getByRole('dialog').getByRole('button', {name: 'Add to board'}).click();
  await expect(page.getByRole('toolbar').getByRole('button')).toHaveText(
    ['', 'Edit and tag', 'Bring to front', 'Print', 'Delete'],
    {useInnerText: true},
  );
  await printBoard(page).click();
  await expect(page.getByRole('dialog')).not.toContainText('very small');
  await confirm(page).click();
  await expect.poll(() => prints(page)).toBe(1);
  await expect(sheet(page)).toContainText('Fruit of the Spirit · Berean Standard Bible');
});
