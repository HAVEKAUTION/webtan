import { test, expect } from '@playwright/test';
test('tips: crossed-out corners in setup; the game menu (Esc) turns tips off and they vanish', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Solo/ }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.locator('.tip-bubble').filter({ hasText: 'Crossed-out' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: '2D' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Game menu' })).toBeVisible();
  await page.getByRole('checkbox', { name: /Beginner tips/ }).uncheck();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Game menu' })).toHaveCount(0);
  await expect(page.locator('.tip-bubble')).toHaveCount(0);
  await expect(page.locator('.blocked-mark')).toHaveCount(0);
});
