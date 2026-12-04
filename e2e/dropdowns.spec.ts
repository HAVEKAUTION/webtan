import { expect, test } from '@playwright/test';

/** Dropdowns open a list in the game's style (D255), and the turn timer takes any time (D255). */
test('a dropdown opens the game list, and a custom turn timer can be set in minutes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('tab', { name: /^Rules/ }).click();
  await page.getByText('More options').click();
  const timer = page.getByLabel('Turn timer');
  await timer.click();
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  await expect(list.getByRole('option', { name: 'Off' })).toBeVisible();
  await list.getByRole('option', { name: 'Custom...' }).click();
  await expect(list).toHaveCount(0);

  await page.getByLabel('Turn time unit').selectOption('min'); // the real dropdown underneath still works
  await page.getByLabel('Turn time', { exact: true }).fill('3');
  await expect(page.getByText(/From 15 seconds/)).toHaveCount(0);
  await page.getByLabel('Turn time', { exact: true }).fill('45');
  await expect(page.getByText('From 15 seconds to 30 minutes.')).toBeVisible();

  // keyboard: Enter opens, arrows move, Escape closes without changing
  await timer.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toHaveCount(0);
});
