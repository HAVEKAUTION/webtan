import { expect, test } from '@playwright/test';
import { midgameSave } from './support/midgame';

/** Owner 2026-12-04: "I don't think we've added quick chats an emotes": now in solo games too, with emotes. */
for (const size of [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 664 },
])
  test(`quick chat and emotes work in a solo game: ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.addInitScript(
      (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
      midgameSave(),
    );
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.getByRole('button', { name: 'Quick chat and emotes' }).click();
    await expect(page.getByRole('menu', { name: 'Quick chat' })).toBeInViewport({ ratio: 1 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/chat-open-${size.name}.png` });
    await page.getByRole('menuitem', { name: 'Baa!' }).click();
    await expect(page.locator('.emote-pop')).toBeVisible();
    await page.waitForTimeout(600);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/emote-${size.name}.png` });
    await expect(page.locator('.qc-msg').first()).toContainText('Baa!');
    await page.waitForTimeout(2100); // the chat limit
    await page.getByRole('button', { name: 'Quick chat and emotes' }).click();
    await page.getByRole('menuitem', { name: 'Good luck!' }).click();
    await expect(page.locator('.qc-msg').last()).toContainText('Good luck!');
  });
