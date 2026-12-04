import { expect, test } from '@playwright/test';

/** Custom matches item 1 (D212): copy a game's board code, then start a new game on exactly that board. */
test('a board code copied from one game starts another on the same board', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const savedHexes = async () => {
    await page.waitForFunction(() => !!localStorage.getItem('webtan.save.v1'));
    return page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('webtan.save.v1')!) as {
        log: { map: { hexes: { q: number; r: number; terrain: string; number?: number }[] } };
      };
      return s.log.map.hexes
        .map((h) => `${h.q},${h.r},${h.terrain},${h.number ?? ''}`)
        .sort()
        .join(' ');
    });
  };

  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByLabel(/^Map/).selectOption('fullyRandom');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  const first = await savedHexes();

  await page.getByRole('button', { name: /^Game menu/ }).click();
  await page.getByRole('button', { name: 'Copy board code' }).click();
  await expect(page.getByRole('button', { name: 'Board code copied' })).toBeVisible();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toMatch(/^[0-9A-Z]{5}(-[0-9A-Z]{1,5})+$/);
  await page.getByRole('button', { name: 'Leave game' }).click();

  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByLabel(/^Map/).selectOption('code');
  await page.getByLabel(/^Board code/).fill('nonsense');
  await expect(page.getByText('That code is not a board')).toBeVisible();
  await page.getByLabel(/^Board code/).fill(code.toLowerCase());
  await expect(page.getByText(/Board found: 19 tiles/)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  expect(await savedHexes()).toBe(first);
  expect(errors).toEqual([]);
  await ctx.close();
});
