import { readFileSync, mkdirSync } from 'node:fs';
import { test } from '@playwright/test';

/**
 * Makes the app's PNG icons and the link preview picture from our own art (D208). Not a test: it runs only with
 * ICONS=1 (`ICONS=1 pnpm e2e icons`) and writes apps/web/public/icons/; commit what it makes.
 */
const OUT = 'apps/web/public/icons';
const svg = readFileSync('apps/web/public/icon.svg', 'utf8');
// full-bleed: the gold fills the square and the W sits in the middle 62%, for phones and Discord (they round or
// crop the corners themselves)
const full = svg
  .replace(/viewBox="[^"]*"/, 'viewBox="-35 -34.7 130 130"')
  .replace(/<rect [^>]*\/>/, '<rect x="-35" y="-34.7" width="130" height="130" fill="#e0a040"/>');

test.skip(!process.env.ICONS, 'only makes icons when ICONS=1');

test('icons', async ({ page }) => {
  mkdirSync(OUT, { recursive: true });
  const shoot = async (src: string, size: number, file: string, transparent = false) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
    );
    await page.screenshot({ path: `${OUT}/${file}`, omitBackground: transparent });
  };
  await shoot(svg, 192, 'icon-192.png', true);
  await shoot(svg, 512, 'icon-512.png', true);
  await shoot(full, 512, 'maskable-512.png');
  await shoot(full, 180, 'apple-touch-icon.png');
  await shoot(full, 1024, 'discord-app-icon.png');
});

test('link preview', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.addInitScript(() => localStorage.setItem('webtan.name', 'Sam'));
  await page.goto('/');
  await page.addStyleTag({
    content:
      '.home-btn, .home-profile, .online-now, .first-game, [role=region] { display: none !important; }',
  });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/preview.jpg`, type: 'jpeg', quality: 86 });
});
