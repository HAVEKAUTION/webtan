import { expect, test } from '@playwright/test';

/** Map workshop (D216): paint an island, see a deal, save it, try it against bots. */
test('paint an island in the workshop, save it and play it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'Map workshop' }).click();
  await expect(page.getByText(/19 tiles/)).toBeVisible();

  // start from empty sea: too small to play
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('button', { name: 'Empty sea' }).click();
  await expect(page.getByText(/Add at least 10 land tiles/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try against bots' })).toBeDisabled();

  // back to a full island, paint one Mountains tile with a 6
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Mountains' }).click();
  await page.locator('[data-spot="0,0"]').first().click();
  await page.getByRole('button', { name: '6', exact: true }).click();
  await page.locator('[data-spot="0,0"]').first().click();
  await page.getByLabel('Island name').fill('Test peak');
  await page.getByRole('button', { name: 'See a deal' }).click();
  await expect(page.locator('.fair-badge')).toBeVisible();
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/workshop.png' });
  await page.getByRole('button', { name: 'Back to painting' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved on this device.')).toBeVisible();
  await page.getByRole('button', { name: /My islands \(1\)/ }).click();
  await expect(page.getByRole('button', { name: /Test peak/ })).toBeVisible();

  await page.getByRole('button', { name: 'Try against bots' }).click();
  await expect(page.getByText(/Board found: 19 tiles/)).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').waitFor({ timeout: 30000 });
  expect(errors).toEqual([]);
});
