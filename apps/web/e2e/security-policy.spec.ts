import {expect, test} from '@playwright/test';

test('the page runs under the security policy, which blocks scripts, frames and requests it does not list', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const violations: string[] = [];

    document.addEventListener('securitypolicyviolation', ({effectiveDirective, blockedURI}) => {
      violations.push(`${effectiveDirective} ${blockedURI}`);
    });
    Object.assign(window, {violations});
  });

  const violations = () => page.evaluate(() => (window as unknown as {violations: string[]}).violations);

  await page.goto('/');
  await expect(page.getByRole('banner').getByRole('link', {name: 'Sign in'})).toBeVisible();
  await expect(page.locator('blockquote')).toBeVisible();
  expect(await violations()).toEqual([]);

  await page.evaluate(() => {
    const script = document.createElement('script');
    const frame = document.createElement('iframe');

    script.src = 'https://blocked.example/script.js';
    frame.src = 'https://blocked.example/';
    document.body.append(script, frame);
    fetch('https://blocked.example/data').catch(() => {});
  });

  await expect
    .poll(async () => new Set((await violations()).map((violation) => violation.split(' ')[0])))
    .toEqual(new Set(['connect-src', 'frame-src', 'script-src-elem']));
});
