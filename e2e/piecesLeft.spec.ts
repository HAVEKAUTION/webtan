import { expect, test } from '@playwright/test';
import { preRollSave } from './support/midgame';

/** Pieces left (D259): the build buttons and the costs card say how many roads, settlements and cities you have. */
test('the build buttons and costs card show pieces left', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const save = preRollSave();
  await page.addInitScript((sv) => {
    localStorage.setItem('webtan.save.v1', JSON.stringify(sv));
    localStorage.setItem('webtan.costs', '1');
  }, save);
  await page.setViewportSize({ width: 1400, height: 950 });
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.locator('button.roll').click();
  await expect(page.getByRole('button', { name: /^Build a road \(\d+ left\)/ })).toBeVisible({
    timeout: 30000,
  });
  await expect(page.getByRole('button', { name: /^Build a settlement \(\d+ left\)/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Upgrade to a city \(4 left\)/ })).toBeVisible();
  await expect(page.locator('.cost-left').first()).toHaveText(/\d+ left/);
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/pieces-left.png' });
  expect(errors).toEqual([]);
});
