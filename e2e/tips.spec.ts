import { test, expect } from '@playwright/test';
import { setupSave } from './support/midgame';

test('tips: crossed-out corners in setup; the game menu (Esc) turns tips off and they vanish', async ({
  page,
}) => {
  // your setup turn after others have built (seat order is random, so a fresh game may start with you)
  await page.addInitScript((sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)), setupSave());
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.locator('.tip-bubble').filter({ hasText: 'Crossed-out' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: '2D' }).click();
  await expect(page.locator('.blocked-mark').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Game menu' })).toBeVisible();
  await page.locator('.menu-fold > summary', { hasText: 'Settings' }).click(); // folded (D235)
  await page.getByRole('checkbox', { name: /Beginner tips/ }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Game menu' })).toHaveCount(0);
  await expect(page.locator('.tip-bubble')).toHaveCount(0);
  await expect(page.locator('.blocked-mark')).toHaveCount(0);
});
