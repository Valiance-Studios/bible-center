import type {Page} from '@playwright/test';

import {expect, test} from '@playwright/test';
import {blockAccount, savedPolicyChangeSeen, uidOf, updateUserRecord} from '../../../scripts/emulator-admin.ts';
import {signInAsNewUser} from './support/auth';
import {FUNCTION_RESULT_TIMEOUT_MS} from './support/functions';

test("the footer's About and Privacy links sit on the same line", async ({page}) => {
  await page.goto('/');

  const footer = page.getByRole('contentinfo');
  // Where each one's text is drawn, not its box: a button centers its text in its height, a link does not unless told.
  const textTop = (name: string, role: 'button' | 'link') =>
    footer.getByRole(role, {name}).evaluate((element) => {
      const range = document.createRange();

      range.selectNodeContents(element);

      return range.getBoundingClientRect().top;
    });

  expect(Math.abs((await textTop('About Bible Center', 'button')) - (await textTop('Privacy', 'link')))).toBeLessThan(
    1,
  );
});

test('the privacy policy is linked from the footer and the register screen', async ({page}) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', {name: 'Privacy'}).click();

  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', {name: 'Privacy policy', level: 1})).toBeVisible();
  await expect(page.getByText('You must be 13 or older to create an account.')).toBeVisible();
  await expect(page.getByRole('link', {name: 'bobbyjuba@gmail.com'})).toHaveAttribute(
    'href',
    'mailto:bobbyjuba@gmail.com',
  );

  await page.goto('/sign-in');
  await page.getByRole('button', {name: 'Create an account'}).click();
  await expect(page.getByText(/^You must be 13 or older\./)).toBeVisible();
  await page.getByRole('link', {name: 'privacy policy'}).click();
  await expect(page).toHaveURL(/\/privacy$/);
});

test.describe('the notice that the privacy policy changed', () => {
  /** Signs in someone who joined on this date. */
  async function signInAsJoined(page: Page, joined: string) {
    const user = await signInAsNewUser(page);
    const uid = await uidOf(user.email);

    await updateUserRecord(uid, {createdAt: new Date(joined)});
    await page.goto('/');

    return {...user, uid};
  }

  /** Waits until the user's record has been read, as the sample board only shows once it has. */
  async function waitForSettings(page: Page) {
    await page.goto('/boards');
    await expect(page.getByRole('article').filter({hasText: 'Sample'})).toBeVisible();
  }

  const notice = (page: Page) => page.getByRole('region', {name: 'Privacy policy change'});

  test('shows to someone who joined before, until they press Got it', async ({page}) => {
    const {uid} = await signInAsJoined(page, '2026-12-01');

    await expect(notice(page)).toContainText('Our privacy policy has changed. It now covers boards');
    // Reading the policy is not the same as saying they have seen the notice.
    await notice(page).getByRole('link', {name: 'Read the policy'}).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByText('Anything you delete can remain in backups for a time')).toBeVisible();
    await notice(page).getByRole('button', {name: 'Got it'}).click();
    await expect(notice(page)).toHaveCount(0);
    await expect.poll(() => savedPolicyChangeSeen(uid)).toBe('2026-12-28');

    await waitForSettings(page);
    await expect(notice(page)).toHaveCount(0);
  });

  test('does not show to someone who joined since', async ({page}) => {
    await signInAsJoined(page, '2027-01-15');
    await waitForSettings(page);
    await expect(notice(page)).toHaveCount(0);
  });

  test('goes for a blocked account too, until the page is loaded again', async ({page}) => {
    const {uid, email} = await signInAsJoined(page, '2026-12-01');

    await blockAccount(uid, email);
    await page.reload();
    await notice(page).getByRole('button', {name: 'Got it'}).click();
    await expect(notice(page)).toHaveCount(0);
    await page.reload();
    await expect(notice(page)).toBeVisible();
    expect(await savedPolicyChangeSeen(uid)).toBeNull();
  });
});

test('someone deletes their account from the account menu, after typing delete', async ({page}) => {
  const user = await signInAsNewUser(page);

  // Something of theirs to delete.
  await page.goto('/read/john/3');
  await page.getByText('For God so loved the world').click();
  await page.getByRole('button', {name: 'Highlight yellow'}).click();
  await expect(page.locator('#v16 mark')).toBeVisible();

  await page.getByRole('button', {name: 'Account menu'}).click();
  await page.getByRole('menuitem', {name: 'Delete account'}).click();

  const dialog = page.getByRole('dialog', {name: 'Delete your account?'});

  await expect(dialog).toContainText(`your account, ${user.email}`);
  await expect(dialog.getByRole('button', {name: 'Delete account'})).toBeDisabled();
  await dialog.getByRole('textbox', {name: 'Type delete to confirm'}).fill('delet');
  await expect(dialog.getByRole('button', {name: 'Delete account'})).toBeDisabled();
  await dialog.getByRole('textbox', {name: 'Type delete to confirm'}).fill('delete');
  await dialog.getByRole('button', {name: 'Delete account'}).click();

  await expect(page).toHaveURL(/\/$/, {timeout: FUNCTION_RESULT_TIMEOUT_MS});
  await expect(page.getByRole('status')).toHaveText(
    'Your account and everything kept for it are deleted. You can still read and search, and create a new account at any time.',
  );
  await expect(page.getByRole('link', {name: 'Sign in'})).toBeVisible();
  await expect(uidOf(user.email)).rejects.toThrow('No account exists');
});

test.describe('on a phone', () => {
  test.use({viewport: {width: 390, height: 844}});

  test('the footer links the privacy policy', async ({page}) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', {name: 'Privacy'}).click();

    await expect(page).toHaveURL(/\/privacy$/);
  });

  test('account pages and deleting the account are in the account menu, not the phone menu', async ({page}) => {
    await signInAsNewUser(page, 'admin');
    await page.getByRole('button', {name: 'Open menu'}).click();

    const phoneMenu = page.getByRole('dialog', {name: 'Bible Center'});

    await expect(phoneMenu.getByRole('link')).toHaveText(['Search', 'Read', 'Topics', 'Memorize', 'Boards']);
    await expect(phoneMenu.getByRole('button', {name: 'Delete account'})).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(phoneMenu).toBeHidden();

    await page.getByRole('button', {name: 'Account menu'}).click();
    await expect(page.getByRole('menuitem')).toHaveText([
      'My verses',
      /^Review/,
      'People',
      'Sign out',
      'Delete account',
    ]);
    await page.getByRole('menuitem', {name: 'Delete account'}).click();
    await expect(page.getByRole('dialog', {name: 'Delete your account?'})).toBeVisible();
  });
});
