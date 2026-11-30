import { test, expect, devices } from '@playwright/test';
test.use({
  ...devices['iPhone 13'],
  browserName: 'chromium',
  channel: 'chrome',
  reducedMotion: 'reduce',
} as never);
test('phone asking for less motion: Settings explains it and Full brings the sea back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Settings/ }).click();
  await expect(page.getByText('This device asks for less motion')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(true);
  await page.locator('.home-panel select').selectOption('full');
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(false);
  await expect(page.getByText('This device asks for less motion')).toHaveCount(0);
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.classList.contains('calm'))).toBe(false);
});
