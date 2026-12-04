/**
 * apps/web/public/_headers (D249): on Cloudflare the web app's files are served without our server, so the
 * headers the home server sends with every file (hosting.ts fileHeaders: the security policy in report-only mode,
 * nosniff, HSTS, permissions, and "cache forever" for the hashed files in /assets) come from this file instead.
 * The file is kept in apps/web/public (copied into every build); after changing hosting.ts's headers, run
 * `pnpm exec tsx apps/server/src/cloudHeaders.ts` (cloudHeaders.test.ts says so when they differ).
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileHeaders } from './hosting';

/** apps/web/public/_headers */
export const WEB_HEADERS = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'web',
  'public',
  '_headers',
);

export function headersFile(): string {
  const block = (path: string, h: Record<string, string>) =>
    `${path}\n${Object.entries(h)
      .filter(([k]) => k !== 'content-type') // Cloudflare knows each file's type
      .map(([k, v]) => `  ${k}: ${v}`)
      .join('\n')}\n`;
  // Cloudflare joins the values when two rules match one file, so the page's cache rule (no-cache) is left to
  // Cloudflare's own default ("max-age=0, must-revalidate", the same thing) and only /assets/* sets one
  const { 'cache-control': _page, ...all } = fileHeaders('/', 'text/html');
  const cache = fileHeaders('/assets/x.js', 'text/javascript')['cache-control']!;
  return `${block('/*', all)}${block('/assets/*', { 'cache-control': cache })}`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  // kept in apps/web/public, so every web build carries it; headers.test.ts fails if it falls out of step
  const out = WEB_HEADERS;
  writeFileSync(out, headersFile());
  console.log(`[cloud] wrote ${out}`);
}
