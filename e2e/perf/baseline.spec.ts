import { test } from '@playwright/test';
import { midgameSave } from '../support/midgame';

/**
 * Baseline measurements (audit Phase 1, 2026-12-04). Not a pass/fail test: prints numbers to compare later.
 * Run alone: pnpm e2e perf
 */
const sizes = [
  { name: 'desktop', width: 1440, height: 900, cpu: 1 },
  { name: 'phone-like (4x slower CPU)', width: 390, height: 844, cpu: 4 },
];
for (const s of sizes)
  test(`baseline: ${s.name}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: s.width, height: s.height });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: s.cpu });
    await page.addInitScript((sv) => {
      localStorage.setItem('webtan.save.v1', JSON.stringify(sv));
      localStorage.setItem('webtan.firstGameOffered', '1');
    }, midgameSave());
    const t0 = Date.now();
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).waitFor();
    const menu = Date.now() - t0;
    const t1 = Date.now();
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.locator('.board3d canvas').waitFor();
    await page.waitForTimeout(500);
    const board = Date.now() - t1;
    const fps = await page.evaluate(
      () =>
        new Promise<{ fps: number; p95: number; worst: number }>((done) => {
          const times: number[] = [];
          let last = performance.now();
          const end = last + 5000;
          const step = (now: number) => {
            times.push(now - last);
            last = now;
            if (now < end) requestAnimationFrame(step);
            else {
              times.sort((a, b) => a - b);
              done({
                fps: Math.round(times.length / 5),
                p95: Math.round(times[Math.floor(times.length * 0.95)]!),
                worst: Math.round(times[times.length - 1]!),
              });
            }
          };
          requestAnimationFrame(step);
        }),
    );
    const heap = await page.evaluate(
      () => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0,
    );
    const bytes = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .reduce((n, e) => n + ((e as PerformanceResourceTiming).transferSize || 0), 0),
    );
    console.log(
      `BASELINE ${s.name}: menu ${menu} ms, board ${board} ms, ${fps.fps} fps (p95 frame ${fps.p95} ms, worst ${fps.worst} ms), JS heap ${(heap / 1e6).toFixed(0)} MB, downloaded ${(bytes / 1e6).toFixed(1)} MB`,
    );
  });
