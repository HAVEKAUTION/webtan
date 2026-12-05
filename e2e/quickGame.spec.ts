import { expect, test } from '@playwright/test';

/** Quick game (D273): one click from Solo to a short game: you and 3 bots, first to 8 points. */
test('Solo > Quick game starts a 4-player game to 8 points at once', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'I know how to play' }).click();
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Quick game/ }).click();
  await expect(page.getByText('Place a settlement', { exact: false }).first()).toBeVisible({
    timeout: 15_000,
  });
  const config = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('webtan.save.v1') ?? 'null') as {
      log?: { config?: { playerCount: number; victoryPoints: number } };
    } | null;
    return save?.log?.config ?? null;
  });
  expect(config).toMatchObject({ playerCount: 4, victoryPoints: 8 });
});
