import { expect, test } from '@playwright/test';
import { specialBuildSave } from './support/midgame';

/** RULES §4.4 (D267): with 5 players you get a chance to build between turns: build buttons and Done, no Trade. */
test('five players: your chance to build between turns, then Done', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
    specialBuildSave(),
  );
  await page.setViewportSize({ width: 1400, height: 950 });
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  const done = page.getByRole('button', { name: /^Done$/ });
  await expect(done).toBeVisible({ timeout: 30000 });
  await expect(page.getByText(/build before the next turn/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Build a road/ })).toBeVisible();
  await expect(page.locator('.actions').getByRole('button', { name: /trade/i })).toHaveCount(0);
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/special-build.png' });
  await done.click();
  await expect(done).toBeHidden({ timeout: 10000 });
  expect(errors).toEqual([]);
});
