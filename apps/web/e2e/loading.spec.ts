import {expect, test} from '@playwright/test';

test('reading a chapter signed out does not load Firestore', async ({page}) => {
  const scripts: string[] = [];

  page.on('request', (request) => scripts.push(request.url()));
  await page.goto('/read/john/3');

  await expect(page.getByRole('heading', {name: 'John 3'})).toBeVisible();
  // The sign-in button shows once Firebase Auth has answered, so anything that would load Firestore has started.
  await expect(page.getByRole('banner').getByRole('link', {name: 'Sign in'})).toBeVisible();
  expect(scripts.filter((url) => /firebase_auth|firebase\/auth/.test(url))).not.toEqual([]);
  expect(scripts.filter((url) => /firestore/i.test(url))).toEqual([]);
});

test('a page whose files are gone reloads the tab once, then opens', async ({page}) => {
  let failures = 0;

  await page.goto('/');
  // As when a release replaced the files while this tab was open.
  await page.route('**/src/pages/TopicsPage.tsx*', async (route) => {
    failures += 1;
    await (failures === 1 ? route.abort() : route.continue());
  });
  await page.getByRole('link', {name: 'Topics', exact: true}).click();

  await expect(page).toHaveURL(/\/topics$/);
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();
  expect(failures).toBe(2);
});
