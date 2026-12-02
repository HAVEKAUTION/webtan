import { expect, test } from '@playwright/test';

/** A stranger's first game (RELEASE_PLAN 2.6, D172): offered once, starts a game with tips on; skipping hides it for good. */
test('a first visit offers a guided game that starts with a tip', async ({ page }) => {
  await page.goto('/');
  const offer = page.getByRole('region', { name: 'New here?' });
  await expect(offer).toBeVisible();
  await offer.getByRole('button', { name: 'Play a guided game' }).click();
  await expect(page.getByText('Place a settlement on a highlighted corner', { exact: false })).toBeVisible({
    timeout: 15_000,
  });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'New here?' })).toHaveCount(0);
});

test('"I know how to play" hides the offer for good', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'I know how to play' }).click();
  await expect(page.getByRole('region', { name: 'New here?' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'New here?' })).toHaveCount(0);
});
