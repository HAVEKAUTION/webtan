import { test } from '@playwright/test';
import { midgameSave } from './support/midgame';

/**
 * Screenshots for the showcase page (docs/showcase, owner 2026-12-02). Skipped in normal runs;
 * take them with: SHOWCASE=1 npx playwright test e2e/showcase.spec.ts
 */
test.skip(!process.env.SHOWCASE, 'showcase screenshots only on request');
const out = (n: string) => `docs/showcase/${n}.png`; // then saved as .jpg for the page
const still = async (page: import('@playwright/test').Page, ms = 2500) => page.waitForTimeout(ms);

test('menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await still(page);
  await page.screenshot({ path: out('menu') });
});

for (const [name, size] of [
  ['board', { width: 1440, height: 900 }],
  ['phone', { width: 430, height: 932 }],
] as const) {
  test(name, async ({ page }) => {
    await page.setViewportSize(size);
    await page.addInitScript(
      (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
      midgameSave(),
    );
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await still(page, 4000);
    const hide = page.getByRole('button', { name: 'Hide tips' });
    if (await hide.isVisible()) await hide.click();
    await still(page, 800);
    await page.screenshot({ path: out(name) });
    if (name === 'board') {
      await page
        .locator('button', { hasText: /^Trade$/ })
        .last()
        .click();
      await still(page, 1500);
      await page.screenshot({ path: out('trade') });
    }
  });
}

test('rules', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: /^How to play/ }).click();
  await page.getByRole('button', { name: 'Where you may build' }).click();
  await still(page, 1200);
  await page.screenshot({ path: out('rules') });
});
