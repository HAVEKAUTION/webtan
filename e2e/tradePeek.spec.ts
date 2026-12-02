import { expect, test } from '@playwright/test';
import { midgameSave } from './support/midgame';

/** Owner 2026-12-04: from the trade desk, look at the board and come back to the same offer. */
test('the trade desk slides away to show the board and comes back with the offer kept', async ({ page }) => {
  await page.addInitScript((sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)), midgameSave());
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.getByRole('button', { name: 'Trade with players or the bank' }).click();
  const players = page.getByRole('menuitem', { name: /With players/ });
  test.skip(await players.isDisabled(), 'no cards to offer in this save');
  await players.click();
  const desk = page.getByRole('dialog', { name: 'Offer a trade' });
  await expect(desk).toBeVisible();
  await desk.getByRole('button', { name: 'Add Ore' }).last().click();
  const before = await desk.locator('.desk-cards').last().innerText();

  await desk.getByRole('button', { name: 'Look at the board' }).click();
  await expect(page.locator('.trade-desk')).not.toBeInViewport();
  await expect(page.locator('.desk-shade')).toHaveCSS('pointer-events', 'none'); // the board can be touched

  await page.getByRole('button', { name: 'Back to the trade' }).click();
  await expect(desk).toBeInViewport();
  expect(await desk.locator('.desk-cards').last().innerText()).toBe(before);
});
