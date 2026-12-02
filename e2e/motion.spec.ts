import { test, expect, devices } from '@playwright/test';
test.use({
  ...devices['iPhone 13'],
  browserName: 'chromium',
  channel: 'chrome',
  reducedMotion: 'reduce',
} as never);
test('motion is full by default even when the phone asks for less; Follow device explains it', async ({
  page,
}) => {
  await page.goto('/');
  // owner 2026-12-02: full by default
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(false);
  await page.getByRole('button', { name: /^Settings/ }).click();
  await page.getByRole('tab', { name: 'Display' }).click();
  await page.locator('.home-panel select').selectOption('auto');
  await expect(page.getByText('This device asks for less motion')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(true);
  await page.locator('.home-panel select').selectOption('full');
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(false);
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(false);
});
