import { expect, test } from '@playwright/test';

/**
 * Bug d7dc3d917d (D247): inside Discord the menu shows at once and Solo works while the Discord sign-in runs behind
 * it; online play waits for the sign-in. Discord is imitated by the frame_id and instance_id it adds to the address
 * (its SDK never answers here, and the config request is held back, so the sign-in stays "in progress").
 */
test('inside Discord: the menu at once, Solo playable, online waits for sign-in', async ({ page }) => {
  await page.route('**/.proxy/api/discord/config', () => {}); // never answered: the sign-in stays in progress
  await page.goto('/?frame_id=f1&instance_id=i-test');
  await expect(page.getByRole('status').filter({ hasText: 'Signing in with Discord' })).toBeVisible();
  // nothing opened for you: Solo is one click away
  await expect(page.locator('.home-panel')).toHaveCount(0);
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByRole('button', { name: /^Start/ }).first()).toBeVisible();
});

test('inside Discord: a failed sign-in says so, offers Try again, and Solo still works', async ({ page }) => {
  await page.route('**/.proxy/api/discord/config', (r) => r.fulfill({ status: 500, body: '{}' }));
  await page.goto('/?frame_id=f1&instance_id=i-test');
  const strip = page.getByRole('alert').filter({ hasText: 'Solo still works' });
  await expect(strip).toBeVisible();
  await expect(strip.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.getByRole('button', { name: /^Multiplayer/ }).click();
  await expect(page.locator('.home-panel').getByRole('button', { name: 'Create a table' })).toHaveCount(0);
  await expect(page.locator('.home-panel').getByRole('button', { name: 'Try again' })).toBeVisible();
});
