import { expect, test } from '@playwright/test';

/** Owner 2026-12-04: music as small as possible. Both copies of each track load and know their length (the
 * seamless loop needs it). */
for (const name of ['seaside-hymn', 'governors-court'])
  for (const ext of ['.webm', '.m4a'])
    test(`music file ${name}${ext} loads with its full length`, async ({ page }) => {
      await page.goto('/');
      const d = await page.evaluate(
        (src) =>
          new Promise<number>((done, fail) => {
            const a = new Audio(src);
            a.preload = 'metadata';
            a.onloadedmetadata = () => done(a.duration);
            a.onerror = () => fail(new Error('cannot play ' + src));
          }),
        `/audio/${name}${ext}`,
      );
      expect(d).toBeGreaterThan(190);
      expect(d).toBeLessThan(210);
    });
