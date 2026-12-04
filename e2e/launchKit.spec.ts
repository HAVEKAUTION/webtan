import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import gifenc from 'gifenc';
import { EMOTES } from '../packages/protocol/src';
import { finishedSave, midgameSave } from './support/midgame';

/**
 * The launch kit (owner 2026-12-05: "start the launch kit and emotes folder", RELEASE_PLAN 0c). Not a test: it runs
 * only with KIT=1 (`KIT=1 pnpm e2e launchKit`) and writes launch-kit/ from the game itself, so the kit always
 * matches the game's current look:
 *   emotes/      every emote as a still PNG (128 for server emoji, 320 for stickers) and, for the ones that move,
 *                an animated GIF (128, loops seamlessly, transparent);
 *   discord/     server icon, banner, invite background, role icons;
 *   directory/   App Directory and Activity art (cover images);
 *   screenshots/ the game on a computer (1920x1080) and a phone (1170x2532).
 * The words (descriptions, welcome post, press kit) live in launch-kit/*.md, written by hand.
 */
test.skip(!process.env.KIT, 'only makes the launch kit when KIT=1');
test.setTimeout(600_000);

const { GIFEncoder, applyPalette, quantize } = gifenc;
const OUT = 'launch-kit';
const dir = (d: string) => {
  mkdirSync(`${OUT}/${d}`, { recursive: true });
  return `${OUT}/${d}`;
};

/** The emote rules from table.css: every rule that mentions .emote-art, and the emote-* keyframes. */
function emoteCss(): string {
  const css = readFileSync('apps/web/src/table.css', 'utf8');
  const blocks: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) {
      blocks.push(css.slice(start, i + 1).trim());
      start = i + 1;
    }
  }
  return blocks
    .filter((b) => {
      const head = b.slice(0, b.indexOf('{'));
      return head.includes('@keyframes emote-') || (head.includes('.emote-art') && !head.includes('@media'));
    })
    .map((b) => b.replace(/^\/\*[\s\S]*?\*\/\s*/, ''))
    .join('\n');
}

const idOf = (label: string) => EMOTES.find((e) => e.label === label)?.id ?? label.toLowerCase();

/** RGBA pixels of a PNG, read back through a canvas in the page. */
async function pixels(page: Page, png: Buffer, size: number): Promise<Uint8ClampedArray> {
  const data = await page.evaluate(
    async ({ b64, size }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0, size, size);
      return Array.from(g.getImageData(0, 0, size, size).data);
    },
    { b64: png.toString('base64'), size },
  );
  return new Uint8ClampedArray(data);
}

test('emotes', async ({ page }) => {
  const out = dir('emotes');
  // the collection in Profile > Emotes draws every emote, earned or not
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: /^Emotes/ }).click();
  const cards = await page.locator('.emote-collection .emote-card').evaluateAll((els) =>
    els.map((el) => ({
      label: (el.getAttribute('aria-label') ?? '').split(',')[0]!,
      svg: el.querySelector('svg.emote-art')!.outerHTML,
    })),
  );
  const css = emoteCss();
  const sheet: string[] = [];
  for (const { label, svg } of cards) {
    const id = idOf(label);
    for (const size of [128, 320]) {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        `<html><head><style>html,body{margin:0;background:transparent}${css}</style></head><body>${svg
          .replace(/width="\d+"/, `width="${size}"`)
          .replace(/height="\d+"/, `height="${size}"`)}</body></html>`,
      );
      await page.screenshot({ path: `${out}/${id}-${size}.png`, omitBackground: true });
    }
    // the moving ones: play the loop, step through it frame by frame, and write a looping GIF
    const moves = /class="e-[a-z]+/.test(svg);
    if (moves) {
      const size = 128;
      await page.setViewportSize({ width: size, height: size });
      await page.evaluate((px) => {
        const svg = document.querySelector('svg')!;
        svg.setAttribute('width', String(px));
        svg.setAttribute('height', String(px));
        svg.classList.add('animate');
      }, size);
      const loopMs = await page.evaluate(() => {
        const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
        let loop = 1;
        for (const a of document.getAnimations()) {
          const t = a.effect!.getComputedTiming();
          const period = Math.round(Number(t.duration) * (String(t.direction).includes('alternate') ? 2 : 1));
          loop = (loop * period) / gcd(loop, period);
        }
        return Math.min(loop, 3600);
      });
      // at most 30 frames: Discord takes animated emoji up to 256 KB
      const frames = Math.max(2, Math.min(30, Math.round((loopMs / 1000) * 20)));
      const gif = GIFEncoder();
      for (let f = 0; f < frames; f++) {
        await page.evaluate(
          (ms) => {
            for (const a of document.getAnimations()) {
              a.pause();
              a.currentTime = ms;
            }
          },
          (f * loopMs) / frames,
        );
        const shot = await page.screenshot({ omitBackground: true });
        const rgba = await pixels(page, shot, size);
        const palette = quantize(rgba, 256, { format: 'rgba4444', oneBitAlpha: true });
        const index = applyPalette(rgba, palette, 'rgba4444');
        const clear = palette.findIndex((p) => p[3] === 0);
        gif.writeFrame(index, size, size, {
          palette,
          delay: Math.round(loopMs / frames),
          transparent: clear >= 0,
          transparentIndex: Math.max(0, clear),
          dispose: 2,
        });
      }
      gif.finish();
      writeFileSync(`${out}/${id}-128.gif`, gif.bytes());
    }
    sheet.push(`| ${label} | \`${id}-128.png\` | \`${id}-320.png\` | ${moves ? `\`${id}-128.gif\`` : '-'} |`);
  }
  writeFileSync(
    `${out}/INDEX.md`,
    `# Emotes\n\nMade by \`KIT=1 pnpm e2e launchKit\` from the game's own drawings. Server emoji: the 128 PNG (or the GIF\nfor an animated emoji). Stickers: the 320 PNG. Names for Discord: the file name without the size, e.g. \`ahoy\`.\n\n| Emote | Emoji (128) | Sticker (320) | Animated (128) |\n|---|---|---|---|\n${sheet.join('\n')}\n`,
  );
});

/** A picture made from HTML on the game's own page, so its fonts (Fraunces, Nunito) are there. */
async function compose(page: Page, w: number, h: number, html: string, path: string) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/');
  await page.waitForTimeout(500);
  await page.evaluate((markup) => {
    document.body.innerHTML = markup;
    // the page's wood background off, so PNGs keep a clear background
    for (const el of [document.documentElement, document.body]) el.style.background = 'transparent';
  }, html);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path, omitBackground: path.endsWith('.png') });
}

const ICON = () => readFileSync('apps/web/public/icon.svg', 'utf8');
const b64 = (p: string) => readFileSync(p).toString('base64');

test('screenshots', async ({ browser }) => {
  const out = dir('screenshots');
  for (const [name, vp, scale, mobile] of [
    ['computer', { width: 1280, height: 720 }, 1.5, false],
    ['phone', { width: 390, height: 844 }, 3, true],
  ] as const) {
    const ctx = await browser.newContext({
      viewport: vp,
      deviceScaleFactor: scale,
      isMobile: mobile,
      hasTouch: mobile,
    });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('webtan.name', 'Sam');
      localStorage.setItem('webtan.firstGameOffered', '1');
    });
    await page.goto('/');
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${out}/${name}-1-menu.jpg`, quality: 90 });
    // a game in progress, tips hidden
    await page.evaluate((sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)), midgameSave());
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.locator('.handbar').waitFor({ timeout: 30000 });
    const hide = page.getByRole('button', { name: /^Hide/ }).first();
    if (await hide.isVisible().catch(() => false)) await hide.click();
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${out}/${name}-2-board.jpg`, quality: 90 });
    await page
      .locator('button', { hasText: /^Trade$/ })
      .last()
      .click();
    await page.waitForTimeout(500);
    await page
      .locator('button', { hasText: /With the bank/ })
      .first()
      .click();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${out}/${name}-3-trade.jpg`, quality: 90 });
    // the end of a game
    await page.evaluate((sv) => localStorage.setItem('webtan.save.v1', JSON.stringify(sv)), finishedSave());
    await page.goto('/');
    await page.getByRole('button', { name: /^Solo/ }).click();
    await page.getByRole('button', { name: /^Continue/ }).click();
    await page.waitForTimeout(4500);
    await page.screenshot({ path: `${out}/${name}-4-game-over.jpg`, quality: 90 });
    await ctx.close();
  }
});

test('discord and directory art', async ({ page }) => {
  // a clean board picture to stand behind the titles: the live island on the menu, buttons hidden
  const art = dir('discord');
  const directory = dir('directory');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.addStyleTag({
    content:
      '.home-nav, .home-profile, .online-now, .first-game, .home-panel, [role=region], .collect-pip { display: none !important; }',
  });
  await page.waitForTimeout(4500);
  const islandPath = `${directory}/island-backdrop.jpg`;
  await page.screenshot({ path: islandPath, type: 'jpeg', quality: 90 });
  const island = b64(islandPath);
  const icon = ICON().replace('<svg ', '<svg width="100%" height="100%" ');

  const title = (big: number, sub: number, align = 'left') => `
    <div style="font-family:'Fraunces',serif;font-weight:800;font-size:${big}px;color:#f4ebd0;line-height:1;
      text-shadow:0 ${big / 16}px 0 #0007,0 0 ${big / 2}px #000a;text-align:${align}">Webtan<span style="color:#f2c14e">.</span></div>
    <div style="font-family:'Fraunces',serif;font-style:italic;font-weight:600;font-size:${sub}px;color:#ffe9b0;
      margin-top:${sub / 2}px;text-shadow:0 2px 6px #000c;text-align:${align}">Settle the island. Trade. Build. Win.</div>`;
  // the island on the right half (its picture is wide sea with the island in the middle), the name on the left
  const scene = (w: number, h: number, left: string, shade = 0.8) => `
    <div style="position:fixed;inset:0;width:${w}px;height:${h}px;overflow:hidden;background:#08202a">
      <img src="data:image/jpeg;base64,${island}" style="position:absolute;height:${h}px;top:0;left:${w * 0.1}px">
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(6,28,36,${shade}) 0%,rgba(6,28,36,${shade * 0.7}) 38%,transparent 62%)"></div>
      <div style="position:absolute;left:${w * 0.06}px;top:50%;transform:translateY(-50%)">${left}</div>
    </div>`;

  // Discord server icon (512, Discord rounds it) and the app icon (already in public/icons, D208)
  await compose(
    page,
    512,
    512,
    `<div style="width:512px;height:512px;background:#e0a040">${ICON()
      .replace(/viewBox="[^"]*"/, 'viewBox="-35 -34.7 130 130"')
      .replace(/<rect [^>]*\/>/, '')
      .replace('<svg ', '<svg width="512" height="512" ')}</div>`,
    `${art}/server-icon-512.png`,
  );
  // server banner (960x540, shows behind the server name), invite background (1920x1080)
  await compose(page, 960, 540, scene(960, 540, title(100, 26)), `${art}/server-banner-960x540.jpg`);
  await compose(
    page,
    1920,
    1080,
    scene(1920, 1080, title(196, 48)),
    `${art}/invite-background-1920x1080.jpg`,
  );
  // App Directory / Activity cover art (16:9) with the app icon beside the name
  const cover = (w: number, h: number) =>
    scene(
      w,
      h,
      `<div style="display:flex;align-items:center;gap:${w * 0.025}px">
         <div style="width:${w * 0.12}px;height:${w * 0.12}px;filter:drop-shadow(0 8px 16px #000a)">${icon}</div>
         <div>${title(w * 0.085, w * 0.022)}</div>
       </div>
       <div style="margin-top:${w * 0.03}px;font-family:'Nunito',sans-serif;font-weight:800;font-size:${w * 0.02}px;
         color:#f4ebd0;text-shadow:0 2px 6px #000c">Free. Play with friends in Discord or in your browser.</div>`,
    );
  await compose(page, 1920, 1080, cover(1920, 1080), `${directory}/cover-1920x1080.jpg`);
  await compose(page, 1024, 576, cover(1024, 576), `${directory}/cover-1024x576.jpg`);

  // role icons (Discord shows them at 16-24 px: one clear picture on the role's colour, 256 px)
  const roles: [string, string, string][] = [
    ['owner', '#d9a441', 'crown'],
    ['team', '#17a6b3', 'ahoy'],
    ['moderator', '#2e6fd8', 'hmm'],
    ['bug-hunter', '#c0392b', 'sneaky'],
    ['founding-tester', '#8e4fc4', 'trophy'],
    ['beta-tester', '#2e9b4a', 'dice'],
  ];
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile' }).click();
  await page.getByRole('tab', { name: /^Emotes/ }).click();
  const svgs = Object.fromEntries(
    await page
      .locator('.emote-collection .emote-card')
      .evaluateAll((els) =>
        els.map((el) => [
          (el.getAttribute('aria-label') ?? '').split(',')[0],
          el.querySelector('svg.emote-art')!.outerHTML,
        ]),
      ),
  ) as Record<string, string>;
  const byId = (id: string) => svgs[EMOTES.find((e) => e.id === id)!.label] ?? '';
  for (const [role, colour, emote] of roles) {
    const hex = '50,4 92,28 92,72 50,96 8,72 8,28';
    await compose(
      page,
      256,
      256,
      `<svg width="256" height="256" viewBox="0 0 100 100" style="position:fixed;inset:0">
         <polygon points="${hex}" fill="${colour}" stroke="#1d140c" stroke-width="5" stroke-linejoin="round"/>
         <polygon points="${hex}" fill="none" stroke="#ffffff55" stroke-width="2" transform="translate(50 50) scale(0.86) translate(-50 -50)"/>
       </svg>
       <div style="position:fixed;left:38px;top:38px;width:180px;height:180px">${byId(emote)
         .replace(/width="\d+"/, 'width="180"')
         .replace(/height="\d+"/, 'height="180"')}</div>`,
      `${art}/role-${role}-256.png`,
    );
  }
});
