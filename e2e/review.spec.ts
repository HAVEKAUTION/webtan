import { test, type Page } from '@playwright/test';
import { finishedSave, midgameSave } from './support/midgame';

/**
 * Visual review screenshots (every screen, PC and phone). Skipped in normal runs; take them with:
 * REVIEW=<folder> pnpm e2e review
 */
test.skip(!process.env.REVIEW, 'review screenshots only on request');
const DIR = process.env.REVIEW ?? '.';
const SIZES = { pc: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } } as const;

async function shot(page: Page, size: string, name: string, ms = 900) {
  await page.waitForTimeout(ms);
  await page.screenshot({ path: `${DIR}/${size}-${name}.png` });
}
/** Clicks if it's there; a missing button just skips that screenshot's setup. */
async function tap(page: Page, name: string | RegExp) {
  const text = typeof name === 'string' ? new RegExp(`^${name}`) : name;
  const b = page.locator('button, [role=tab]').filter({ hasText: text }).last();
  if (await b.isVisible().catch(() => false)) await b.click().catch(() => {});
}
const close = (page: Page) =>
  page
    .locator('.close-x')
    .first()
    .click()
    .catch(() => {});

for (const [size, vp] of Object.entries(SIZES)) {
  test.describe(size, () => {
    test.use({ viewport: vp, deviceScaleFactor: 1, actionTimeout: 4000 });

    test('menus', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('webtan.name', 'Reviewer'));
      await page.goto('/');
      await shot(page, size, '01-menu', 2500);
      await tap(page, /^Solo/);
      await shot(page, size, '02-solo');
      await tap(page, /^New game/);
      await shot(page, size, '03-new-game', 2600); // after the island fades in
      await page
        .getByRole('tab', { name: /^Rules/ })
        .click()
        .catch(() => {});
      await page
        .getByText('More options')
        .click()
        .catch(() => {});
      await shot(page, size, '04-new-game-options');
      await page.goto('/');
      await tap(page, /^Multiplayer/);
      await shot(page, size, '05-mp-casual');
      await tap(page, /^Ranked$/);
      await shot(page, size, '06-mp-ranked');
      await tap(page, /^Friends$/);
      await shot(page, size, '07-mp-friends');
      await page.goto('/');
      await tap(page, /^Settings/);
      for (const [i, t] of ['Sound', 'Display', 'Game', 'Help', 'News'].entries()) {
        await tap(page, t);
        await shot(page, size, `08-settings-${i}-${t.replace(/\W/g, '')}`);
      }
      await page.goto('/');
      await tap(page, /^How to play/);
      await shot(page, size, '09-how-to-play');
      await page.goto('/');
      await page.getByRole('button', { name: 'Your profile' }).click();
      for (const t of ['Showcase', 'Voyage', 'Achievements', 'Statistics', 'Matches', 'Friends', 'Account']) {
        await tap(page, new RegExp(`^${t}$`));
        await shot(page, size, `10-profile-${t}`);
      }
    });

    test('game', async ({ page }) => {
      await page.addInitScript(
        (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
        midgameSave(),
      );
      await page.goto('/');
      await tap(page, /^Solo/);
      await tap(page, /^Continue/);
      await page.locator('.board3d canvas').waitFor();
      await shot(page, size, '20-board', 3500);
      await tap(page, 'Hide tips');
      await shot(page, size, '21-board-no-tips');
      await page
        .locator('button[title="Game log and dice"]')
        .click()
        .catch(() => {});
      await shot(page, size, '22-log');
      await page
        .locator('button[title="Game log and dice"]')
        .click()
        .catch(() => {});
      await page
        .locator('button[title^="Cards"], button[title="The bank"]')
        .first()
        .click()
        .catch(() => {});
      await shot(page, size, '23-cards');
      await page
        .locator('button[title^="Cards"], button[title="The bank"]')
        .first()
        .click()
        .catch(() => {});
      await page
        .locator('.banner-chat')
        .first()
        .click()
        .catch(() => {});
      await shot(page, size, '24-chat');
      await page.keyboard.press('Escape');
      await page
        .locator('button', { hasText: /^Trade$/ })
        .last()
        .click()
        .catch(() => {});
      await shot(page, size, '25-trade', 1500);
      await close(page);
      await page.keyboard.press('Escape');
      await page
        .locator('button[title="Game menu (Esc)"]')
        .click()
        .catch(() => {});
      await shot(page, size, '26-game-menu');
    });

    test('end of game', async ({ page }) => {
      await page.addInitScript(
        (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
        finishedSave(),
      );
      await page.goto('/');
      await tap(page, /^Solo/);
      await tap(page, /^Continue/);
      await shot(page, size, '30-victory', 3000);
      await tap(page, /^Stats$/);
      await shot(page, size, '31-victory-stats');
    });
  });
}
