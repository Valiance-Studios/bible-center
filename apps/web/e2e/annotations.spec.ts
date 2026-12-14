import type {Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {createTestUser, register, signInAsNewUser, signInWithGoogle} from './support/auth';

const VERSE_1 = 'In the beginning was the Word';
const VERSE_2 = 'He was with God in the beginning.';
const VERSE_3 = 'Through Him all things were made';
const VERSE_4 = 'In Him was life';

/** Signs in a new user, who has no annotations, and opens John 1. */
async function openChapterAsNewUser(page: Page) {
  const user = await signInAsNewUser(page);

  await page.goto('/read/john/1');
  await expect(page.getByRole('button', {name: 'Account menu'})).toBeVisible();
  await expect(page.getByText(VERSE_1)).toBeVisible();

  return user;
}

test('someone signed out can read, and is told how to annotate', async ({page}) => {
  await page.goto('/read/john/1');

  await expect(page.getByText('to highlight, bookmark and add notes to verses.')).toBeVisible();

  await page.getByText(VERSE_1).click();

  await expect(page.getByRole('button', {name: 'Highlight'})).toHaveCount(0);
});

test('a verse range can be highlighted, survives a reload, and can be removed', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_1).click();
  await expect(page.getByText('John 1:1 selected. Select another verse to make a range.')).toBeVisible();

  await page.getByText(VERSE_3).click();
  await expect(page.getByText('John 1:1–3 selected.')).toBeVisible();

  await page.getByRole('button', {name: 'Highlight yellow'}).click();

  await expect(page.locator('#v1 mark')).toBeVisible();
  await expect(page.locator('#v2 mark')).toBeVisible();
  await expect(page.locator('#v3 mark')).toBeVisible();
  await expect(page.locator('#v4 mark')).toHaveCount(0);

  await page.reload();
  await expect(page.locator('#v2 mark')).toBeVisible();

  // Selecting all of it shows its color, and choosing that color again removes it.
  await page.getByText(VERSE_1).click();
  await page.getByText(VERSE_3).click();
  await expect(
    page.getByText(
      'John 1:1–3 is highlighted yellow. Choose another color to change it, or yellow again to remove it.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('button', {name: 'Highlight yellow'})).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', {name: 'Highlight yellow'}).click();

  await expect(page.locator('mark')).toHaveCount(0);
});

test('clearing one verse of a highlighted range keeps the verses either side', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_1).click();
  await page.getByText(VERSE_3).click();
  await page.getByRole('button', {name: 'Highlight yellow'}).click();
  await expect(page.locator('#v3 mark')).toBeVisible();

  await page.getByText(VERSE_2).click();
  await expect(page.getByText('John 1:2 is highlighted yellow.', {exact: false})).toBeVisible();
  await page.getByRole('button', {name: 'Highlight yellow'}).click();
  await expect(page.getByRole('group', {name: 'Highlight color'})).toHaveCount(0);

  for (const check of [() => Promise.resolve(), () => page.reload()]) {
    await check();
    await expect(page.locator('#v1 mark')).toBeVisible();
    await expect(page.locator('#v2 mark')).toHaveCount(0);
    await expect(page.locator('#v3 mark')).toBeVisible();
  }
});

test('highlighting across two highlights joins them, and clearing it removes them all', async ({page}) => {
  await openChapterAsNewUser(page);

  for (const [verse, id] of [
    [VERSE_1, '#v1'],
    [VERSE_3, '#v3'],
  ] as const) {
    // Starting from a fresh page each time keeps the last highlight's verse from being selected.
    await page.reload();
    await page.getByText(verse).click();
    await page.getByRole('button', {name: 'Highlight yellow'}).click();
    await expect(page.locator(`${id} mark`)).toBeVisible();
  }

  await page.reload();
  await page.getByText(VERSE_1).click();
  await page.getByText(VERSE_3).click();
  await expect(page.getByText('John 1:1–3 is partly highlighted', {exact: false})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Highlight yellow'})).toHaveAttribute('aria-pressed', 'false');
  // Joining them removes one, and each removal lowers the count on the user's record, one write at a time.
  await page.getByRole('button', {name: 'Highlight yellow'}).click();
  await expect(page.locator('#v2 mark')).toBeVisible();

  await page.reload();
  await page.getByText(VERSE_1).click();
  await page.getByText(VERSE_3).click();
  await page.getByRole('button', {name: 'Highlight yellow'}).click();

  await expect(page.locator('mark')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(VERSE_1)).toBeVisible();
  await expect(page.locator('mark')).toHaveCount(0);
});

test('a linked verse stays outlined until the reader picks verses, and deselecting leaves none', async ({page}) => {
  await page.goto('/read/john/1#v3');
  await expect(page.locator('#v3')).toHaveCSS('outline-style', 'solid');

  await page.getByText(VERSE_3).click();
  await expect(page).toHaveURL(/\/read\/john\/1$/);
  await expect(page.getByText('John 1:3 selected.')).toBeVisible();

  await page.getByText(VERSE_3).click();
  await expect(page.getByText('John 1:3 selected.')).toHaveCount(0);
  await expect(page.locator('#v3')).toHaveCSS('outline-style', 'none');

  // Picking another verse moves the outline off the linked one too.
  await page.goto('/read/john/1#v3');
  await page.getByText(VERSE_1).click();
  await expect(page).toHaveURL(/\/read\/john\/1$/);
  await expect(page.locator('#v3')).toHaveCSS('outline-style', 'none');
  await expect(page.locator('#v1')).toHaveCSS('outline-style', 'solid');
});

test('a highlight can be any of five colors, and changed to another', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_1).click();
  await expect(page.getByRole('group', {name: 'Highlight color'}).getByRole('button')).toHaveCount(5);
  await page.getByRole('button', {name: 'Highlight green'}).click();
  await expect(page.locator('#v1 mark')).toBeVisible();

  await page.reload();
  await page.getByText(VERSE_1).click();
  await expect(page.getByText('John 1:1 is highlighted green.', {exact: false})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Highlight green'})).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', {name: 'Highlight purple'})).toHaveAttribute('aria-pressed', 'false');

  // Another color changes it in place, rather than removing it. The tools close once it is saved.
  await page.getByRole('button', {name: 'Highlight purple'}).click();
  await expect(page.getByRole('group', {name: 'Highlight color'})).toHaveCount(0);
  await expect(page.locator('#v1 mark')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.reload();
  await page.getByText(VERSE_1).click();
  await expect(page.getByText('John 1:1 is highlighted purple.', {exact: false})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Highlight purple'})).toHaveAttribute('aria-pressed', 'true');
});

test('a range selected backwards works too', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_3).click();
  await page.getByText(VERSE_2).click();

  await expect(page.getByText('John 1:2–3 selected.')).toBeVisible();
});

test('a verse range can be bookmarked, showing the ribbon', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_2).click();
  await page.getByText(VERSE_4).click();
  await page.getByRole('button', {name: 'Bookmark', exact: true}).click();
  await page
    .getByRole('dialog', {name: 'Save John 1:2–4 to'})
    .getByRole('checkbox', {name: /Bookmarks/})
    .check();
  await page.getByRole('button', {name: 'Save', exact: true}).click();

  await expect(page.locator('#v2').getByRole('img', {name: 'Bookmarked'})).toBeVisible();

  await page.reload();
  await expect(page.locator('#v2').getByRole('img', {name: 'Bookmarked'})).toBeVisible();

  await page.getByText(VERSE_3).click();
  await page.getByRole('button', {name: 'Bookmarked', exact: true}).click();
  await page.getByRole('checkbox', {name: /Bookmarks/}).uncheck();
  await page.getByRole('button', {name: 'Remove bookmark'}).click();

  await expect(page.getByRole('img', {name: 'Bookmarked'})).toHaveCount(0);
});

test('a note can be added, edited and deleted', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_1).click();
  await page.getByRole('button', {name: 'Add note'}).click();
  await expect(page.getByRole('button', {name: 'Save note'})).toBeDisabled();

  await page.getByRole('textbox', {name: 'Note'}).fill('My first thought.');
  await page.getByRole('button', {name: 'Save note'}).click();

  // The dialog closes once the save finishes, and its open text box would also match the note's words.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('My first thought.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', {name: 'Edit note on John 1:1'}).click();
  await page.getByRole('textbox', {name: 'Note'}).fill('A better thought.');
  await page.getByRole('button', {name: 'Save note'}).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('A better thought.')).toBeVisible();
  await expect(page.getByText('My first thought.')).toHaveCount(0);

  await page.getByRole('button', {name: 'Edit note on John 1:1'}).click();
  await page.getByRole('button', {name: 'Delete note'}).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('A better thought.')).toHaveCount(0);
});

test('annotations appear in every translation', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByText(VERSE_2).click();
  await page.getByRole('button', {name: 'Highlight yellow'}).click();
  await expect(page.locator('#v2 mark')).toBeVisible();

  await page.getByLabel('Translation').selectOption('kjv');

  await expect(page.locator('#v2 mark')).toHaveText('The same was in the beginning with God.');
});

test('a keyboard user can select verses with the number buttons', async ({page}) => {
  await openChapterAsNewUser(page);

  await page.getByRole('button', {name: 'Select verse 2', exact: true}).focus();
  await page.keyboard.press('Enter');

  await expect(page.getByText('John 1:2 selected.')).toBeVisible();
  await expect(page.getByRole('button', {name: 'Select verse 2', exact: true})).toHaveAttribute('aria-pressed', 'true');
});

test("one user never sees another user's annotations", async ({browser}) => {
  const firstContext = await browser.newContext();
  const first = await firstContext.newPage();

  await openChapterAsNewUser(first);
  await first.getByText(VERSE_1).click();
  await first.getByRole('button', {name: 'Highlight yellow'}).click();
  await expect(first.locator('#v1 mark')).toBeVisible();
  await firstContext.close();

  const secondContext = await browser.newContext();
  const second = await secondContext.newPage();

  await openChapterAsNewUser(second);
  await expect(second.getByRole('button', {name: 'Select verse 1', exact: true})).toBeVisible();
  await expect(second.locator('mark')).toHaveCount(0);
  await secondContext.close();
});

test('an account that has not confirmed its email cannot annotate', async ({page}) => {
  await register(page, createTestUser(), 'a-long-test-password');
  await expect(page.getByRole('heading', {name: 'Check your email'})).toBeVisible();

  await page.goto('/read/john/1');
  await expect(page.getByText(VERSE_1)).toBeVisible();
  await page.getByText(VERSE_1).click();

  await expect(page.getByRole('button', {name: 'Highlight'})).toHaveCount(0);
});

test("a signed-in user's translation follows them to another browser", async ({browser}) => {
  const firstContext = await browser.newContext();
  const first = await firstContext.newPage();
  const user = await openChapterAsNewUser(first);

  await first.getByLabel('Translation').selectOption('kjv');
  await expect(first.getByLabel('Translation')).toHaveValue('kjv');
  // Give the save a moment to reach the emulator before leaving.
  await first.waitForTimeout(500);
  await firstContext.close();

  const secondContext = await browser.newContext();
  const second = await secondContext.newPage();

  await signInWithGoogle(second, user);
  await expect(second.getByRole('button', {name: 'Account menu'})).toBeVisible();
  await second.getByRole('banner').getByRole('link', {name: 'Read'}).click();

  await expect(second.getByLabel('Translation')).toHaveValue('kjv');
  await secondContext.close();
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('a range can be highlighted, and the page does not scroll sideways', async ({page}) => {
    await openChapterAsNewUser(page);

    await page.getByText(VERSE_1).click();
    await page.getByText(VERSE_2).click();
    await page.getByRole('button', {name: 'Highlight yellow'}).click();

    await expect(page.locator('#v2 mark')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
