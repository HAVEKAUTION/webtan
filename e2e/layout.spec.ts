/**
 * Layout audit (owner 2026-12-01: nothing should overlap). A real mid-game at six screen sizes and in the busy
 * moments (log, stats, sound, build mode, explain): no HUD part may cover another or leave the screen. A pop-up
 * drawn on top of the HUD is fine; anything showing through underneath is not.
 */
import { expect, test, type Page } from '@playwright/test';
import { botTurnSave, midgameSave } from './support/midgame';

const SIZES = [
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'monitor', width: 1920, height: 1080 },
  { name: 'small-laptop', width: 1366, height: 768 },
  { name: 'tablet', width: 1024, height: 768, touch: true },
  { name: 'phone', width: 390, height: 664, touch: true },
  { name: 'phone-landscape', width: 844, height: 390, touch: true },
];
const PARTS = [
  '.banners .banner',
  '.banner-feed > *',
  '.status',
  '.tip-bubble',
  '.costs-card',
  '.rail',
  '.camera-controls',
  '.handbar',
  '.actions',
  '.toasts',
  '.clock-dial',
  '.scores',
  '.trade-wrap',
  '.dice',
  '.side-panel',
  '.error-toast',
  '.qc',
  '.confirm-build',
  '.explain-card',
  '.offer',
];

async function overlaps(page: Page) {
  return page.evaluate((parts) => {
    const els: { sel: string; el: Element; r: DOMRect }[] = [];
    for (const sel of parts)
      document.querySelectorAll(sel).forEach((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (
          r.width > 2 &&
          r.height > 2 &&
          cs.visibility !== 'hidden' &&
          cs.display !== 'none' &&
          Number(cs.opacity) > 0.05
        )
          els.push({ sel, el, r });
      });
    const out: string[] = [];
    const vw = innerWidth,
      vh = innerHeight;
    for (const a of els) {
      if (a.r.left < -1 || a.r.top < -1 || a.r.right > vw + 1 || a.r.bottom > vh + 1)
        out.push(
          `OFFSCREEN ${a.sel} ${Math.round(a.r.left)},${Math.round(a.r.top)} ${Math.round(a.r.right)}x${Math.round(a.r.bottom)}`,
        );
    }
    for (let i = 0; i < els.length; i++)
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i]!,
          b = els[j]!;
        if (a.sel === b.sel && a.sel === '.banners .banner') continue;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (w <= 3 || h <= 3) continue;
        // a deliberate pop-up drawn over the HUD is fine: only flag it when the lower one shows through on top
        const x = Math.max(a.r.left, b.r.left) + w / 2,
          y = Math.max(a.r.top, b.r.top) + h / 2;
        const top = document.elementFromPoint(x, y);
        const owner = top && (a.el.contains(top) ? a : b.el.contains(top) ? b : null);
        const overlay = (e: { sel: string }) =>
          ['.side-panel', '.qc', '.explain-card', '.offer', '.confirm-build'].includes(e.sel);
        if (owner && overlay(owner)) continue;
        out.push(`${a.sel} x ${b.sel} (${Math.round(w)}x${Math.round(h)})`);
      }
    return out;
  }, PARTS);
}

for (const s of SIZES) {
  test(`nothing overlaps: ${s.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: s.width, height: s.height },
      hasTouch: !!s.touch,
      isMobile: s.name.startsWith('phone'),
    });
    const page = await ctx.newPage();
    const save = midgameSave();
    await page.addInitScript((sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)), save);
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.locator('.handbar').waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    const report = async (label: string) => {
      const o = await overlaps(page);
      expect(o, `${s.name} ${label}`).toEqual([]);
    };
    await report('main');
    const rail = async (name: RegExp) => {
      // an upright phone folds the toolbar (D231): open it first
      const fold = page.locator('.rail-fold');
      if ((await fold.isVisible()) && (await fold.getAttribute('aria-expanded')) !== 'true')
        await fold.click();
      return page.locator('.rail').getByRole('button', { name });
    };
    await (await rail(/^Game log/)).click();
    await page.waitForTimeout(400);
    await report('log');
    await page.locator('.side-panel').getByRole('tab', { name: 'Dice' }).click();
    await page.waitForTimeout(400);
    await report('stats');
    await page.keyboard.press('Escape');
    // quick chat open (D193): the panel under the banners
    await page.locator('.banner:has(.you)').getByRole('button', { name: 'Quick chat and emotes' }).click();
    await page.waitForTimeout(300);
    await report('chat');
    await page.keyboard.press('Escape');
    await page.keyboard.press('1');
    await page.waitForTimeout(400);
    await report('build');
    await page.keyboard.press('1');
    await (await rail(/^Explain/)).click();
    await page.locator('.banners .banner').first().click();
    await page.waitForTimeout(400);
    await report('explain');
    await ctx.close();
  });
}

for (const s of SIZES) {
  test(`nothing overlaps while bots play: ${s.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: s.width, height: s.height },
      hasTouch: !!s.touch,
      isMobile: s.name.startsWith('phone'),
    });
    const page = await ctx.newPage();
    await page.addInitScript(
      (sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)),
      botTurnSave(),
    );
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.locator('.banner-feed > *').first().waitFor({ state: 'attached', timeout: 15000 });
    // notes come and go within seconds: look often
    for (let i = 0; i < 24; i++) {
      expect(await overlaps(page), `${s.name} bots ${i}`).toEqual([]);
      await page.waitForTimeout(120);
    }
    await ctx.close();
  });
}

// Interface size at its biggest (owner 2026-12-04, D190): each screen's limit must still leave room for everything.
for (const s of SIZES) {
  test(`nothing overlaps at the biggest interface size: ${s.name}`, async ({ browser }) => {
    const ctx = await browser.newContext({
      viewport: { width: s.width, height: s.height },
      hasTouch: !!s.touch,
      isMobile: s.name.startsWith('phone'),
    });
    const page = await ctx.newPage();
    const save = midgameSave();
    await page.addInitScript((sv) => {
      localStorage.setItem('webtan.save.v1', JSON.stringify(sv));
      localStorage.setItem('webtan.uiSize', '1.4');
    }, save);
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.locator('.handbar').waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    expect(await overlaps(page), `${s.name} big main`).toEqual([]);
    const rail = async (name: RegExp) => {
      // an upright phone folds the toolbar (D231): open it first
      const fold = page.locator('.rail-fold');
      if ((await fold.isVisible()) && (await fold.getAttribute('aria-expanded')) !== 'true')
        await fold.click();
      return page.locator('.rail').getByRole('button', { name });
    };
    await (await rail(/^Game log/)).click();
    await page.waitForTimeout(400);
    expect(await overlaps(page), `${s.name} big log`).toEqual([]);
    await page.keyboard.press('Escape');
    await page.keyboard.press('1');
    await page.waitForTimeout(400);
    expect(await overlaps(page), `${s.name} big build`).toEqual([]);
    await ctx.close();
  });
}
