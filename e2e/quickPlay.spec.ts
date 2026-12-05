import { expect, test, type Browser } from '@playwright/test';

/**
 * Quick play (D273): two strangers press Quick play, land at the same table in a seat each, see the countdown,
 * and the server starts the game by itself with bots in the empty seats (after 45 s).
 */
async function named(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  await page.addInitScript((n) => localStorage.setItem('webtan.name', n), name);
  await page.goto('/');
  await page.getByRole('button', { name: /^Multiplayer/ }).click();
  return page;
}

test('Quick play seats strangers together and starts by itself with bots', async ({ browser }) => {
  test.setTimeout(120_000);
  const ana = await named(browser, 'Quick Ana');
  await ana.getByRole('button', { name: /^Quick play/ }).click();
  await expect(ana.getByRole('status').filter({ hasText: 'Quick play.' })).toContainText(/starts in \d+ s/);
  const code = (await ana.locator('.table-code b').textContent())!.trim();
  await expect(ana.getByRole('button', { name: 'Start game' })).toHaveCount(0); // the server starts it

  const ben = await named(browser, 'Quick Ben');
  await ben.getByRole('button', { name: /^Quick play/ }).click();
  await expect(ben.locator('.table-code b')).toHaveText(code);
  await expect(ana.getByText('2 of 4 seats taken')).toBeVisible();

  // after the wait: two bots join and the game is on (setup asks the first player to place a settlement)
  await expect(ana.locator('.lobby-screen')).toHaveCount(0, { timeout: 60_000 });
  await expect(ben.locator('.lobby-screen')).toHaveCount(0, { timeout: 10_000 });
});
