import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * A build id for every page, bug report and crash log (audit 01: "tag every report with the build version"):
 * the commit's short hash and the build date, e.g. "3f2a9c1 2026-12-04". Read from .git directly because the
 * server's Docker build has no git tool; just the date if there's no .git.
 */
function buildId(): string {
  const date = new Date().toISOString().slice(0, 10);
  try {
    const git = resolve(__dirname, '../../.git');
    const head = readFileSync(resolve(git, 'HEAD'), 'utf8').trim();
    let hash = head;
    if (head.startsWith('ref: ')) {
      const ref = head.slice(5);
      const loose = resolve(git, ref);
      hash = existsSync(loose)
        ? readFileSync(loose, 'utf8').trim()
        : (readFileSync(resolve(git, 'packed-refs'), 'utf8')
            .split(String.fromCharCode(10))
            .find((l) => l.trim().endsWith(' ' + ref))
            ?.split(' ')[0] ?? '');
    }
    return hash ? `${hash.slice(0, 7)} ${date}` : date;
  } catch {
    // a deploy archive has no .git, but carries BUILD_ID (tools/server.ts)
    try {
      return `${readFileSync(resolve(__dirname, '../../BUILD_ID'), 'utf8').trim()} ${date}`;
    } catch {
      return date;
    }
  }
}
process.env.VITE_APP_VERSION ??= buildId();

/**
 * Accounts (/api) and online tables (/ws) live on the game server (apps/server). In development and preview the
 * page is served by Vite, so those requests are passed on to it. The Host header is kept (no changeOrigin): the
 * server checks that requests come from the page's own address.
 */
const target = `http://localhost:${process.env.WEBTAN_SERVER_PORT ?? 8787}`;
const proxy = {
  '/api': { target },
  '/ws': { target, ws: true },
};

export default defineConfig({
  plugins: [react()],
  // allowedHosts: Tailscale device names (*.ts.net) can open the dev server from a phone; plain IPs always work.
  server: { port: 5173, allowedHosts: ['.ts.net'], proxy },
  preview: { proxy },
  // The 3D board (Three.js) is one lazy chunk of ~800 KB (~220 KB gzip); it loads only when a game opens.
  build: { chunkSizeWarningLimit: 900 },
});
