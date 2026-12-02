import { expect, test, type Browser } from '@playwright/test';

/** Multiplayer > Open tables (D171): a host makes a table public; a stranger finds it in the list and joins. */
async function named(browser: Browser, name: string) {
  const page = await (await browser.newContext()).newPage();
  await page.addInitScript((n) => localStorage.setItem('webtan.name', n), name);
  await page.goto('/');
  return page;
}

test('a public table shows in Open tables and a stranger can join it', async ({ browser }) => {
  test.setTimeout(60_000);
  const ana = await named(browser, 'Open Ana');
  await ana.getByRole('button', { name: /^Multiplayer/ }).click();
  await ana.getByRole('button', { name: 'Create a table' }).click();
  const code = (await ana.locator('.table-code b').textContent())!.trim();
  await ana.getByRole('button', { name: 'Open for a person' }).first().click();
  await ana.locator('label', { hasText: 'Public table' }).locator('select').selectOption('yes');

  const ben = await named(browser, 'Open Ben');
  await ben.getByRole('button', { name: /^Multiplayer/ }).click();
  const row = ben.locator('.open-tables li', { hasText: 'Open Ana' });
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole('button', { name: 'Join' }).click();
  await expect(ben.locator('.table-code b')).toHaveText(code);
});
