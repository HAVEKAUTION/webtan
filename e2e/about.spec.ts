import { expect, test } from '@playwright/test';

/** Owner 2026-12-04: the Terms page (and its neighbours) opened from the menu was cream text on cream paper. */
test('About pages from Settings are readable: dark text on the light page', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('webtan.firstGameOffered', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: /^Settings/ }).click();
  await page.getByRole('tab', { name: 'Help' }).click();
  for (const tab of ['Terms', 'Privacy', 'Fair play', 'Credits']) {
    await page.locator('.settings-links').getByRole('button', { name: tab }).click();
    const dialog = page.getByRole('dialog', { name: 'About Webtan' });
    await expect(dialog).toBeVisible();
    const lum = await dialog
      .locator('.about-body p')
      .first()
      .evaluate((el) => {
        const [r, g, b] = getComputedStyle(el).color.match(/\d+/g)!.map(Number);
        return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255;
      });
    expect(lum, `${tab} text brightness`).toBeLessThan(0.35);
    await dialog.locator('.close-x').click();
    await expect(dialog).toBeHidden();
  }
});

test("Settings has tabs, and What's new shows the patch notes and clears its marker", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('webtan.firstGameOffered', '1'));
  await page.goto('/');
  await page.getByRole('button', { name: /^Settings/ }).click();
  for (const t of ['Display', 'Game', 'Sound']) {
    await page.getByRole('tab', { name: t }).click();
    await expect(page.getByRole('tabpanel', { name: t })).toBeVisible();
  }
  const news = page.getByRole('tab', { name: /^News/ });
  await expect(news.locator('.collect-pip')).toBeVisible();
  await news.click();
  await expect(page.locator('.patch-notes li').first()).toBeVisible();
  await expect(news.locator('.collect-pip')).toHaveCount(0);
});

/** Discord's app review needs the privacy policy and terms at their own addresses (D207). */
test('Privacy and Terms have pages of their own', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Webtan: Privacy' })).toBeVisible();
  await expect(page.getByText('we keep as little as we can')).toBeVisible();
  await page.getByRole('link', { name: 'Terms' }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole('heading', { name: 'Webtan: Terms' })).toBeVisible();
  await page.getByRole('link', { name: 'Play Webtan' }).click();
  await expect(page.getByText('Settle the island')).toBeVisible();
});
