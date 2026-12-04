import { expect, test } from '@playwright/test';

/** Custom matches item 1 (D212): copy a game's board code, then start a new game on exactly that board. */
test('a board code copied from one game starts another on the same board', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  /** The running game's board code, from the game menu (the menu is closed again afterwards). */
  const copyCode = async () => {
    await page.getByRole('button', { name: /^Game menu/ }).click();
    await page.getByText('Report a bug, game log and board').click(); // folded section (D235)
    await page.getByRole('button', { name: 'Copy board code' }).click();
    await expect(page.getByRole('button', { name: 'Board code copied' })).toBeVisible();
    return page.evaluate(() => navigator.clipboard.readText());
  };

  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('tab', { name: /^Island/ }).click();
  await page.getByRole('button', { name: /^Anything goes/ }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  const code = await copyCode();
  expect(code).toMatch(/^[0-9A-Z]{5}(-[0-9A-Z]{1,5})+$/);
  await page.getByRole('button', { name: 'Leave game' }).click();

  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('tab', { name: /^Island/ }).click();
  await page.getByRole('tab', { name: 'Board code' }).click();
  await page.getByLabel(/^Board code/).fill('nonsense');
  await expect(page.getByText('That code is not a board')).toBeVisible();
  await page.getByLabel(/^Board code/).fill(code.toLowerCase());
  await expect(page.getByText(/Board found: 19 tiles/)).toBeVisible();
  await expect(page.locator('.fair-badge')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  expect(await copyCode()).toBe(code);
  expect(errors).toEqual([]);
  await ctx.close();
});
