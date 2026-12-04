import { expect, test } from '@playwright/test';

/** Map workshop (D216): paint an island, see a deal, save it, try it against bots. */
test('paint an island in the workshop, save it and play it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^Map workshop/ }).click();
  await page.getByRole('button', { name: 'Build an island' }).click();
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

/** Players' maps (D222): the shelf lists published islands, says why you can't publish yet, and plays one. */
test("players' maps: browse the shelf, see the level lock, play an island", async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const tiles: { q: number; r: number; terrain: string; number?: number | 'random' }[] = [];
  for (let q = -2; q <= 2; q++)
    for (let r = -2; r <= 2; r++)
      if (Math.abs(q + r) <= 2)
        tiles.push(
          q === 0 && r === 0 ? { q, r, terrain: 'desert' } : { q, r, terrain: 'random', number: 'random' },
        );
  await page.route('**/api/maps?**', (route) =>
    route.fulfill({
      json: {
        maps: [
          {
            id: 7,
            name: 'Shared Isle',
            author: 'Tester',
            authorCode: 'X',
            tiles: tiles.length,
            likes: 4,
            liked: false,
            mine: false,
            created: 0,
            draft: { name: 'Shared Isle', tiles },
          },
        ],
        you: { signedIn: true, level: 2, slots: 0, used: 0, nextAt: 0 },
      },
    }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: /^Map workshop/ }).click();
  await page.getByRole('button', { name: 'Build an island' }).click();
  await page.getByRole('button', { name: 'Players\u2019 maps' }).click();
  await expect(page.getByText('Shared Isle')).toBeVisible();
  await expect(page.getByText(/Publishing opens at level 3/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Publish/ })).toBeDisabled();
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/players-maps.png' });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30000 });
  expect(errors).toEqual([]);
});
