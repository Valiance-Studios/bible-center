import type {Locator, Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {blockAccount, savedSampleBoardHidden, uidOf} from '../../../scripts/emulator-admin.ts';
import {signInAsNewUser} from './support/auth';

const NOT_SAVED = 'changes here are not saved';

function sampleCard(page: Page) {
  return page.getByRole('article').filter({hasText: 'Sample'});
}

function item(page: Page, name: string) {
  return page.getByRole('article', {name});
}

async function placeOf(locator: Locator) {
  return locator.evaluate((element: HTMLElement) => [element.style.left, element.style.top]);
}

test.describe('signed out', () => {
  test.beforeEach(async ({page}) => {
    // The stills come from YouTube, which the tests do not need.
    await page.route('https://i.ytimg.com/**', (route) => route.abort());
  });

  test('the sample opens from Boards without Firestore, and shows its photos and verses', async ({page}) => {
    const requests: string[] = [];

    page.on('request', (request) => requests.push(request.url()));
    await page.goto('/boards');
    await expect(sampleCard(page)).toContainText('Sample 20 items');
    // With no account, there is nowhere to remember hiding it.
    await expect(page.getByRole('button', {name: 'Actions for the sample board'})).toHaveCount(0);
    await sampleCard(page).getByRole('link', {name: 'Psalm 23'}).click();

    await expect(page).toHaveURL(/\/boards\/sample\/psalm-23$/);
    await expect(page.getByRole('heading', {name: 'Psalm 23', level: 1})).toBeVisible();
    await expect(page.getByText(NOT_SAVED)).toBeVisible();
    await expect(page.getByRole('link', {name: 'Sign in to make boards'})).toBeVisible();
    await expect(page.getByRole('img', {name: /marble statue of a young shepherd/})).toHaveJSProperty(
      'naturalWidth',
      676,
    );
    await expect(item(page, 'Verse: Psalm 23:1–3')).toContainText('The LORD is my shepherd');
    expect(requests.filter((url) => /firestore|firebase_storage|firebase\/storage/i.test(url))).toEqual([]);
  });

  test('items move with a drag or keys, and go back, with no way to edit or delete them', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');

    const verse = item(page, 'Verse: Psalm 23:1–3');
    const start = await placeOf(verse);
    const box = await verse.boundingBox();

    if (!box) {
      throw new Error('The verse is not on screen.');
    }

    await expect(page.getByRole('button', {name: 'Put everything back'})).toHaveCount(0);
    await page.mouse.move(box.x + 100, box.y + box.height - 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 160, box.y + box.height + 20, {steps: 4});
    await page.mouse.up();
    await expect.poll(() => placeOf(verse)).toEqual(['60px', '275px']);

    await verse.getByRole('button', {name: /^Move Verse/}).press('ArrowRight');
    await expect.poll(() => placeOf(verse)).toEqual(['76px', '275px']);

    const tools = page.getByRole('toolbar');

    // The handle comes first, with no text of its own.
    await expect(tools.getByRole('button')).toHaveText(['', 'Bring to front', 'Print'], {useInnerText: true});
    await verse.getByRole('button', {name: /^Move Verse/}).press('Delete');
    await expect(verse).toBeVisible();

    await page.getByRole('button', {name: 'Put everything back'}).click();
    await expect(page.getByRole('status')).toHaveText('Everything is back where it started.');
    expect(await placeOf(verse)).toEqual(start);
  });

  test('the handle appears above an item it is pointed at, and can be reached to drag it', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');

    const photo = item(page, 'Photo: The Good Shepherd');
    const start = await placeOf(photo);
    const box = await photo.boundingBox();
    const handle = await photo.getByRole('button', {name: /^Move Photo/}).boundingBox();

    if (!box || !handle) {
      throw new Error('The photo and its handle are not on screen.');
    }

    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    const isHandleAt = () =>
      page.evaluate(([left, top]) => !!document.elementFromPoint(left, top)?.closest('[data-grip]'), [x, y] as const);

    // It covers nothing of the item, and is out of the way until the item is pointed at.
    expect(handle.y + handle.height).toBeLessThanOrEqual(box.y);
    expect(await isHandleAt()).toBe(false);
    await page.mouse.move(x, box.y + 40);
    await expect.poll(isHandleAt).toBe(true);

    // It stays as the pointer crosses the gap to it.
    await page.mouse.move(x, y, {steps: 20});
    expect(await isHandleAt()).toBe(true);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 30, {steps: 4});
    await page.mouse.up();
    await expect
      .poll(() => placeOf(photo))
      .toEqual([`${parseInt(start[0] ?? '') + 40}px`, `${parseInt(start[1] ?? '') + 30}px`]);
  });

  test('search opens the carousel at what it finds, and the board link opens the second board', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');
    await page.getByRole('searchbox', {name: 'Search this board'}).fill('questions');
    await page.getByRole('button', {name: /Text in Quiet waters/}).click();
    await expect(item(page, 'Carousel: Quiet waters')).toContainText('4 of 4');

    await page.getByRole('searchbox', {name: 'Search this board'}).fill('david the shepherd');
    await page.getByRole('button', {name: /^Board link/}).click();
    await expect(item(page, 'Board link: David the shepherd')).toContainText('6 items · Sample');
    await page.getByRole('toolbar').getByRole('link', {name: 'Open board'}).click();

    await expect(page.getByRole('heading', {name: 'David the shepherd', level: 1})).toBeVisible();
    await expect(item(page, 'Verse: 1 Samuel 16:11')).toBeVisible();
    await expect(item(page, 'Board link: Psalm 23')).toBeVisible();
  });

  test('an address with no sample board says so', async ({page}) => {
    await page.goto('/boards/sample/missing');

    await expect(page.getByRole('heading', {name: 'This board could not be found'})).toBeVisible();
  });
});

test('a new account sees the sample, and hiding it is remembered until it is shown again', async ({page}) => {
  const uid = await uidOf((await signInAsNewUser(page)).email);

  await page.goto('/boards');
  await expect(page.getByRole('heading', {name: 'No boards yet'})).toBeVisible();
  await page.getByRole('button', {name: 'Actions for the sample board'}).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Hide sample board']);
  await page.getByRole('menuitem', {name: 'Hide sample board'}).click();

  await expect(page.getByRole('status')).toHaveText(
    'The sample board is hidden. You can show it again below your boards.',
  );
  await expect(sampleCard(page)).toHaveCount(0);

  const show = page.getByRole('button', {name: 'Show the sample board'});

  await expect.poll(() => savedSampleBoardHidden(uid)).toBe(true);
  await page.reload();
  await expect(show).toBeVisible();
  await expect(sampleCard(page)).toHaveCount(0);

  await show.click();
  await expect(sampleCard(page)).toBeVisible();
  await expect(show).toHaveCount(0);
  await sampleCard(page).getByRole('link', {name: 'Psalm 23'}).click();
  await page.getByRole('link', {name: 'Start your own board'}).click();
  await expect(page).toHaveURL(/\/boards$/);
});

test('a blocked account can open the sample, but not hide it or start a board', async ({page}) => {
  const user = await signInAsNewUser(page);

  await blockAccount(await uidOf(user.email), user.email);
  await page.goto('/boards');
  await expect(sampleCard(page)).toBeVisible();
  await expect(page.getByRole('button', {name: 'Actions for the sample board'})).toHaveCount(0);
  await sampleCard(page).getByRole('link', {name: 'Psalm 23'}).click();

  await expect(page.getByText(NOT_SAVED)).toBeVisible();
  await expect(page.getByRole('link', {name: 'Start your own board'})).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('the strip offers sign-in until something moves', async ({page}) => {
    await page.goto('/boards/sample/psalm-23');

    await expect(page.getByText('Try it out. Changes are not saved.')).toBeVisible();
    await expect(page.getByRole('link', {name: 'Sign in'})).toBeVisible();
    await page.getByRole('button', {name: /^Move Text: Welcome/}).press('ArrowDown');
    await expect(page.getByRole('button', {name: 'Put everything back'})).toBeVisible();
    await expect(page.getByRole('link', {name: 'Sign in'})).toHaveCount(0);
    await expect(page.getByRole('toolbar').getByRole('button')).toHaveText(['', 'Front', 'Print'], {
      useInnerText: true,
    });
  });
});
