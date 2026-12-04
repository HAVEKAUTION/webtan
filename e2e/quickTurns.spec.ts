import { expect, test } from '@playwright/test';
import { preRollSave } from './support/midgame';

/** Quicker turns (D229): with Roll for me on, your dice roll by themselves when your turn starts. */
test('Roll for me rolls at the start of your turn', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const save = preRollSave();
  await page.addInitScript((sv) => {
    localStorage.setItem('webtan.save.v1', JSON.stringify(sv));
    localStorage.setItem('webtan.autoRoll', '1');
  }, save);
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByText(/build, trade, or end your turn/).first()).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: /^Game menu/ }).click();
  await page.locator('.menu-fold > summary', { hasText: 'Settings' }).click(); // folded (D235)
  await expect(page.getByLabel('Roll for me')).toBeChecked();
  expect(errors).toEqual([]);
});
