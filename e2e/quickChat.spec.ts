import { expect, test } from '@playwright/test';
import { midgameSave } from './support/midgame';

/**
 * Owner 2026-12-04: quick chat like a mobile card battler: a badge on your own banner, emotes and phrases come out
 * of the sender's banner, some emotes earned. Works in solo games too.
 */
for (const size of [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'phone', width: 390, height: 664 },
])
  test(`quick chat and emotes come out of your banner: ${size.name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.addInitScript(
      (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
      midgameSave(),
    );
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    const mine = page.locator('.banner:has(.you)');
    await mine.getByRole('button', { name: 'Quick chat and emotes' }).click();
    const panel = page.getByRole('menu', { name: 'Quick chat' });
    await expect(panel).toBeInViewport({ ratio: 1 });
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/chat-open-${size.name}.png` });

    // a locked emote says how to earn it instead of sending
    await panel.getByRole('menuitem', { name: 'All hail! (locked)' }).click();
    await expect(panel.locator('.qc-hint')).toContainText('Win 10 games');
    // the families: one face each, the chosen one's emotes below
    await panel.getByRole('tab', { name: /^Islanders/ }).click();
    await expect(panel.getByRole('menuitem', { name: 'Timber! (locked)' })).toBeVisible();
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/chat-islanders-${size.name}.png` });
    await panel.getByRole('tab', { name: /^Sheep/ }).click();

    await panel.getByRole('menuitem', { name: 'Baa!' }).click();
    await expect(mine.locator('.speech-emote')).toBeVisible();
    await page.waitForTimeout(500);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/emote-${size.name}.png` });

    await page.waitForTimeout(2100); // the chat limit
    await mine.getByRole('button', { name: 'Quick chat and emotes' }).click();
    await panel.getByRole('tab', { name: 'Banter' }).click();
    await panel.getByRole('menuitem', { name: "Dice won't roll themselves!" }).click();
    await expect(mine.locator('.speech')).toContainText("Dice won't roll themselves!");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/speech-${size.name}.png` });
  });
