import { expect, test } from '@playwright/test';

/** The profile screen (owner 2026-12-01): its own screen with tabs, a showcase, and a rewards track to claim. */
test('profile opens as its own screen; level rewards can be claimed and shown off', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('webtan.name', 'Sam');
    localStorage.setItem(
      'webtan.progress.v1',
      JSON.stringify({
        version: 1,
        xp: 300, // level 3
        shells: 0,
        achievements: { firstWin: '2026-12-01T10:00:00.000Z' },
        stats: { played: 2, wins: 1, pointsTotal: 17 },
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();

  await expect(page.locator('.profile-screen h1')).toHaveText('Sam');
  await expect(page.locator('.pf-title')).toHaveText('Newcomer');
  // two levels reached, two rewards waiting
  await expect(page.locator('.pf-pip')).toHaveText('2');

  await page.getByRole('tab', { name: /Voyage/ }).click();
  await page.getByRole('button', { name: 'Claim all 2' }).click();
  await expect(page.locator('.pf-node.got')).toHaveCount(2);
  await expect(page.locator('.pf-pip')).toHaveCount(0);

  // the claimed calling card can now be picked; a later one is still locked
  await page.getByRole('tab', { name: 'Showcase' }).click();
  await page.getByRole('button', { name: 'Golden fields' }).click();
  await expect(page.getByRole('button', { name: 'Golden fields' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /Misty peaks/ })).toBeDisabled();
  // the achievement can be featured
  await page.getByRole('button', { name: 'First harvest' }).click();
  await expect(page.locator('.pf-feat.got')).toHaveText(/First harvest/);

  await page.getByRole('tab', { name: 'Statistics' }).click();
  await expect(page.locator('.pf-panel').first()).toContainText('50%');

  // choices survive a reload; Esc goes back to the menu
  await page.reload();
  await page.getByRole('button', { name: 'Your profile' }).click();
  await expect(page.locator('.pf-feat.got')).toHaveText(/First harvest/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.profile-screen')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Your profile' })).toBeVisible();
});

/** The emote deck (owner 2026-12-05: pick the emotes you use in game from a collection with rarities). */
test('the emote deck: choose a slot, then an emote, and it swaps in', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem(
      'webtan.progress.v1',
      JSON.stringify({ version: 1, xp: 300, shells: 0, achievements: {}, stats: { played: 1 } }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Emotes' }).click();
  await expect(page.getByRole('button', { name: /^Deck slot/ })).toHaveCount(8);
  await expect(page.getByRole('button', { name: 'Deck slot 1: Ahoy!' })).toBeVisible();
  // a locked one says how to earn it
  await page.getByRole('button', { name: /^Struck ore!, Epic, locked/ }).click();
  await expect(page.locator('.qc-hint')).toContainText('Iron highlands');
  // slot 1, then Good game: the two swap places
  await page.getByRole('button', { name: 'Deck slot 1: Ahoy!' }).click();
  await page.getByRole('button', { name: /^Good game, Common/ }).click();
  await expect(page.getByRole('button', { name: 'Deck slot 1: Good game' })).toBeVisible();
  if (process.env.SHOTS)
    await page.screenshot({ path: `${process.env.SHOTS}/emote-deck.png`, fullPage: true });
  // kept after a reload
  await page.reload();
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: 'Emotes' }).click();
  await expect(page.getByRole('button', { name: 'Deck slot 1: Good game' })).toBeVisible();
});
