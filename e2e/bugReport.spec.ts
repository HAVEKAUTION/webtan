import { expect, test } from '@playwright/test';

/** Report a bug (docs/BETA.md 4, D179): from the game menu, with the game's record, to our server. */
test('a player can send a bug report with the game record from the game menu', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('webtan.firstGameOffered', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /^Game menu/ }).click();
  await page.getByText('Report a bug, game log and board').click(); // folded section (D235)
  await page.getByRole('button', { name: 'Report a bug' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report a bug' });
  await dialog.getByRole('textbox').fill('e2e: the dice looked odd');
  const sent = page.waitForRequest((r) => r.url().endsWith('/api/bug-report'));
  await dialog.getByRole('button', { name: 'Send report' }).click();
  const body = (await sent).postDataJSON() as { text: string; log: { actions: unknown[] } | null };
  expect(body.text).toContain('dice looked odd');
  expect(Array.isArray(body.log?.actions)).toBe(true);
  await expect(dialog.getByText(/Thank you! Report/)).toBeVisible();
});
