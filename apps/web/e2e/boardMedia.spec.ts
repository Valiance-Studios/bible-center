import type {Locator, Page} from '@playwright/test';
import type {TestUser} from './support/auth';

import {expect, test} from '@playwright/test';

import {savedPhotoBytes, setItemCount, storedPhoto, uidOf, updateUserRecord} from '../../../scripts/emulator-admin.ts';

import {signInAsNewUser} from './support/auth';

/** A 40 by 30 green PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQ0AAAgDsIlFBJpQiQw4mvRveupExGKxWCwWi8VisVj8N16CaiSKYDCqvwAAAABJRU5ErkJggg==',
  'base64',
);

type Kind = 'Photo' | 'Video' | 'Text' | 'Verse' | 'Carousel';

/** Signs in as someone new and opens a new, empty board. */
async function openNewBoard(page: Page, title: string): Promise<TestUser> {
  const user = await signInAsNewUser(page);

  await page.goto('/boards');
  await page.getByRole('button', {name: 'Start a board'}).click();
  await page.getByRole('dialog').getByLabel('Title').fill(title);
  await page.getByRole('dialog').getByRole('button', {name: 'Create board'}).click();
  await page.getByRole('link', {name: 'Open it'}).click();
  await expect(page.getByRole('heading', {name: title, level: 1})).toBeVisible();

  return user;
}

function boardIdOf(page: Page): string {
  return new URL(page.url()).pathname.split('/').at(-1) ?? '';
}

async function openAddMenu(page: Page) {
  await page.getByRole('banner').getByRole('button', {name: 'Add item'}).click();
}

async function addItem(page: Page, kind: Kind) {
  await openAddMenu(page);
  await page.getByRole('menuitem', {name: new RegExp(`^${kind}`)}).click();
}

async function addTag(dialog: Locator, tag: string) {
  await dialog.getByLabel('Tags').fill(tag);
  await dialog.getByLabel('Tags').press('Enter');
}

function item(page: Page, name: string) {
  return page.getByRole('article', {name});
}

async function choosePhoto(page: Page, file: {name: string; mimeType: string; buffer: Buffer}) {
  await page.getByRole('dialog').locator('input[type="file"]').setInputFiles(file);
}

test('photos upload, show on the board, and go with their item', async ({page}) => {
  const user = await openNewBoard(page, 'Psalm 23 study');
  const uid = await uidOf(user.email);

  await addItem(page, 'Photo');
  const form = page.getByRole('dialog', {name: 'Add a photo'});

  await expect(form.getByRole('button', {name: 'Add to board'})).toBeDisabled();
  await choosePhoto(page, {name: 'field.png', mimeType: 'image/png', buffer: PNG});
  await expect(form.getByRole('img', {name: 'The chosen photo'})).toBeVisible();
  // A description is required.
  await expect(form.getByRole('button', {name: 'Add to board'})).toBeDisabled();
  await form.getByLabel('Description').fill('A green field under a pale sky');
  await form.getByLabel('Caption').fill('Green pastures');
  await addTag(form, 'rest');
  await form.getByRole('button', {name: 'Add to board'}).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Added the photo. Drag it where you like.');

  const photo = item(page, 'Photo: Green pastures');
  const picture = photo.getByRole('img', {name: 'A green field under a pale sky'});

  await expect(photo).toContainText('Green pastures');
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(40);

  // The file is stored at the item's path, and its size is reserved on the owner's record.
  const boardId = boardIdOf(page);
  const itemId = (await photo.getAttribute('data-item')) ?? '';
  const stored = await storedPhoto(boardId, itemId);

  expect(stored?.contentType).toBe('image/png');
  expect(await savedPhotoBytes(uid)).toBe(stored?.size);

  // It is read again, through the Storage rules, after a reload, and found by its caption.
  await page.reload();
  await expect
    .poll(() =>
      item(page, 'Photo: Green pastures')
        .getByRole('img', {name: 'A green field under a pale sky'})
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBe(40);
  await page.getByRole('searchbox', {name: 'Search this board'}).fill('pastures');
  await page.getByRole('button', {name: /^Photo Green pastures/}).click();

  await page
    .getByRole('toolbar', {name: 'Actions for Photo: Green pastures'})
    .getByRole('button', {name: 'Delete'})
    .click();
  const question = page.getByRole('dialog', {name: 'Delete this photo?'});

  await expect(question).toContainText('The photo is removed from the board and deleted. This cannot be undone.');
  await question.getByRole('button', {name: 'Delete'}).click();
  await expect(item(page, 'Photo: Green pastures')).toHaveCount(0);
  await expect.poll(() => storedPhoto(boardId, itemId)).toBeNull();
  expect(await savedPhotoBytes(uid)).toBe(0);
});

test('a photo over 10 MB is refused before it uploads, and a full account cannot add one', async ({page}) => {
  const user = await openNewBoard(page, 'Holiday');

  await addItem(page, 'Photo');
  await choosePhoto(page, {name: 'IMG_2041.JPG', mimeType: 'image/jpeg', buffer: Buffer.alloc(11 * 1024 * 1024)});
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
    'IMG_2041.JPG is 11 MB. Choose a photo of up to 10 MB.',
  );
  await page.getByRole('dialog').getByRole('button', {name: 'Cancel'}).click();

  await updateUserRecord(await uidOf(user.email), {photoBytes: 1024 * 1024 * 1024});
  await page.reload();
  await addItem(page, 'Photo');
  const form = page.getByRole('dialog', {name: 'Add a photo'});

  await expect(form.getByRole('button', {name: 'Choose a photo'})).toBeDisabled();
  await expect(form.getByRole('status')).toHaveText(/^Your photos take up 1 GB, the most one account can keep\./);
});

test('videos show a still until Play is pressed, and only then load the player', async ({page}) => {
  const fromYouTube: string[] = [];
  const stills: string[] = [];

  // A 1 by 1 PNG, so the test needs no network.
  await page.route('https://i.ytimg.com/**', async (route) => {
    stills.push(route.request().url());
    await route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
  });
  await page.route('https://www.youtube-nocookie.com/**', async (route) => {
    fromYouTube.push(route.request().url());
    await route.fulfill({contentType: 'text/html', body: '<p>A player</p>'});
  });
  await openNewBoard(page, 'Worship');
  await addItem(page, 'Video');
  const form = page.getByRole('dialog', {name: 'Add a video'});
  const link = form.getByLabel('Link to the video');

  await link.fill('https://example.com/watch?v=dQw4w9WgXcQ');
  await expect(form).toContainText("This link isn't to a YouTube, Vimeo or Facebook video.");
  await link.fill('https://fb.watch/abcDEF123/');
  await expect(form).toContainText('Short Facebook links don’t say which video they are.');
  await link.fill('https://youtu.be/dQw4w9WgXcQ');
  await expect(form.getByRole('img', {name: 'A YouTube video, shown as a still until it is played'})).toBeVisible();
  await expect(form).toContainText('Its still image comes from YouTube.');
  await expect(form.locator('img')).toHaveJSProperty('naturalWidth', 1);
  await form.getByLabel('Caption').fill('Psalm 23, sung');
  await form.getByRole('button', {name: 'Add to board'}).click();

  const video = item(page, 'Video: Psalm 23, sung');

  await expect(video).toContainText('YouTube');
  await expect(video.locator('img')).toHaveJSProperty('naturalWidth', 1);
  expect(stills).toContain('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
  expect(fromYouTube).toEqual([]);
  await video.getByRole('button', {name: 'Play Psalm 23, sung'}).click();
  await expect(video.locator('iframe')).toHaveAttribute(
    'src',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
  );
  await expect.poll(() => fromYouTube.length).toBeGreaterThan(0);

  // While it plays, its handle stays without being pointed at or selected, clear of the player's own controls.
  await page.mouse.click(5, 400);
  await expect(page.getByRole('toolbar')).toHaveCount(0);
  const player = await video.locator('iframe').boundingBox();
  const handle = await video.getByRole('button', {name: /^Move Video/}).boundingBox();

  if (!player || !handle) {
    throw new Error('The player and the handle are not on screen.');
  }

  expect(handle.y + handle.height).toBeLessThanOrEqual(player.y);
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 60, handle.y + handle.height / 2 + 40, {steps: 5});
  await page.mouse.up();
  await expect
    .poll(async () => Math.round((await video.locator('iframe').boundingBox())?.x ?? 0))
    .toBe(Math.round(player.x + 60));
  await expect(video.locator('iframe')).toBeVisible();
});

test('carousels hold several items, step through them both ways, and open at what search finds', async ({page}) => {
  await openNewBoard(page, 'Quiet times');
  await addItem(page, 'Carousel');
  const form = page.getByRole('dialog', {name: 'Add a carousel'});

  await form.getByLabel('Title').fill('Quiet waters');
  await expect(form).toContainText('Nothing in this carousel yet. Add at least one item.');
  await expect(form.getByRole('button', {name: 'Add to board'})).toBeDisabled();

  await form.getByRole('button', {name: 'Text', exact: true}).click();
  const text = page.getByRole('dialog', {name: 'Add text to Quiet waters'});

  await text.getByLabel('Text', {exact: true}).fill('Where do I find rest this week?');
  await addTag(text, 'rest');
  await text.getByRole('button', {name: 'Add to carousel'}).click();

  await form.getByRole('button', {name: 'Verse', exact: true}).click();
  const verse = page.getByRole('dialog', {name: 'Add a verse to Quiet waters'});

  await verse.getByLabel('Reference').fill('Psalm 23:2');
  await expect(verse).toContainText('He makes me lie down in green pastures');
  await addTag(verse, 'water');
  await verse.getByRole('button', {name: 'Add to carousel'}).click();

  await expect(form.getByRole('listitem')).toHaveText([/^1\. Text/, /^2\. Verse/]);
  await form.getByRole('button', {name: 'Move Psalm 23:2 up'}).click();
  await expect(form.getByRole('listitem')).toHaveText([/^1\. VersePsalm 23:2Tags: water/, /^2\. Text/]);
  await form.getByRole('button', {name: 'Add to board'}).click();
  await expect(form).toBeHidden();

  const carousel = item(page, 'Carousel: Quiet waters');

  await expect(carousel).toContainText('1 of 2');
  await expect(carousel).toContainText('He makes me lie down in green pastures');
  await carousel.getByRole('button', {name: 'Next in Quiet waters'}).click();
  await expect(carousel).toContainText('2 of 2');
  await expect(carousel).toContainText('Where do I find rest this week?');
  // The arrows wrap around, both ways.
  await carousel.getByRole('button', {name: 'Next in Quiet waters'}).click();
  await expect(carousel).toContainText('1 of 2');
  await carousel.getByRole('button', {name: 'Previous in Quiet waters'}).click();
  await expect(carousel).toContainText('2 of 2');
  await carousel.getByRole('button', {name: '1 of 2: Verse, Psalm 23:2'}).click();
  await expect(carousel).toContainText('1 of 2');

  // Each item in it is found by its tags, and opens the carousel at it.
  await page.getByRole('searchbox', {name: 'Search this board'}).fill('rest');
  await page.getByRole('button', {name: /^Text in Quiet waters/}).click();
  await expect(carousel).toContainText('2 of 2');
  await expect(page.getByRole('toolbar', {name: 'Actions for Carousel: Quiet waters'})).toBeVisible();

  // Its order is saved; taking an item out saves too.
  await page.reload();
  await expect(item(page, 'Carousel: Quiet waters')).toContainText('He makes me lie down in green pastures');
  await item(page, 'Carousel: Quiet waters').getByRole('button', {name: /^Move/}).focus();
  await page
    .getByRole('toolbar', {name: 'Actions for Carousel: Quiet waters'})
    .getByRole('button', {name: 'Edit and tag'})
    .click();
  const edit = page.getByRole('dialog', {name: 'Edit carousel'});

  await edit.getByRole('button', {name: 'Remove Where do I find rest this week? from the carousel'}).click();
  await edit.getByRole('button', {name: 'Save'}).click();
  await expect(edit).toBeHidden();
  await expect(item(page, 'Carousel: Quiet waters')).not.toContainText('of 2');

  await item(page, 'Carousel: Quiet waters').getByRole('button', {name: /^Move/}).focus();
  await page.keyboard.press('Delete');
  const question = page.getByRole('dialog', {name: 'Delete this carousel?'});

  await expect(question).toContainText('This deletes Quiet waters and the item in it. This cannot be undone.');
  await question.getByRole('button', {name: 'Delete'}).click();
  await expect(item(page, 'Carousel: Quiet waters')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', {name: 'This board is empty'})).toBeVisible();
});

test('a full board says so where items are added', async ({page}) => {
  await openNewBoard(page, 'Full');
  await setItemCount(boardIdOf(page), 500);
  await page.reload();
  await openAddMenu(page);

  await expect(page.getByRole('menuitem', {name: /^Text/})).toBeDisabled();
  await expect(page.getByRole('menu').getByRole('status')).toHaveText(
    'This board has 500 items, the most one board can hold. Delete some, or start another board.',
  );
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('the plus beside search opens a sheet of what can be added', async ({page}) => {
    await openNewBoard(page, 'Pocket notes');

    const search = page.getByRole('searchbox', {name: 'Search this board'});
    const add = page.getByRole('banner').getByRole('button', {name: 'Add item'});
    const searchBox = await search.boundingBox();
    const addBox = await add.boundingBox();

    // They share a row: the plus sits beside the search box, after it.
    expect(
      searchBox && addBox && Math.abs(searchBox.y + searchBox.height / 2 - (addBox.y + addBox.height / 2)),
    ).toBeLessThan(4);
    expect(searchBox && addBox && addBox.x > searchBox.x).toBe(true);
    await expect(page.getByRole('link', {name: 'Back to boards'})).toBeVisible();

    await add.click();
    const sheet = page.getByRole('dialog', {name: 'Add to Pocket notes'});

    await sheet.getByRole('button', {name: /^Text/}).click();
    const form = page.getByRole('dialog', {name: 'Add text'});

    await form.getByLabel('Text', {exact: true}).fill('Pray for the week ahead.');
    await form.getByRole('button', {name: 'Add to board'}).click();
    await expect(item(page, 'Text: Pray for the week ahead.')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Zoom 60%. Reset to 100%'})).toBeVisible();
  });
});
