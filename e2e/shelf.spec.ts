import { expect, test } from '@playwright/test';

/** Map shelf (D215): pick a named map in New game, see its note, play it, copy its board code. */
test('a map from the shelf starts a game on its own shape', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('tab', { name: /^Island/ }).click();
  await page.getByRole('tab', { name: 'Map shelf' }).click();
  await page.getByRole('button', { name: /^Lagoon/ }).click();
  await expect(page.getByText(/A ring of land round a calm lake/)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /^Game menu/ }).click();
  await page.getByText('Report a bug, game log and board').click(); // folded section (D235)
  await page.getByRole('button', { name: 'Copy board code' }).click();
  await expect(page.getByRole('button', { name: 'Board code copied' })).toBeVisible();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  // the Lagoon has 18 tiles, so its code lists its own shape: longer than a standard board's
  expect(code.replace(/-/g, '').length).toBeGreaterThan(60);
  expect(errors).toEqual([]);
  await ctx.close();
});
