/**
 * What changes when the server faces the internet rather than a living room (docs/RELEASE_PLAN.md). All settings come
 * from environment variables, so the same build runs on a laptop and on any host:
 *
 *   PUBLIC=1          internet mode: no "LAN" table (anyone could wander into it), only tables with join codes
 *   TRUST_PROXY=1     the host puts a proxy in front: take the visitor's address from X-Forwarded-For
 *   LOG_DIR=/data/logs   where game logs go (default: logs/ in the repository)
 *   LOG_KEEP_DAYS=14  game logs older than this are deleted at start and once a day (0 keeps everything)
 *   DATA_DIR=/data    where the accounts database lives (default: data/ in the repository)
 *   PUBLIC_ORIGIN=https://webtan.example   the site's address, for passkeys (default: taken from each request)
 */
import { readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

export interface HostingConfig {
  public: boolean;
  trustProxy: boolean;
  logDir: string | null;
  logKeepDays: number;
  dataDir: string | null;
  publicOrigin: string | null;
}

const yes = (v: string | undefined) => v === '1' || v?.toLowerCase() === 'true';

export function readConfig(env: Record<string, string | undefined>): HostingConfig {
  const keep = Number(env.LOG_KEEP_DAYS ?? (yes(env.PUBLIC) ? 14 : 0));
  return {
    public: yes(env.PUBLIC),
    trustProxy: yes(env.TRUST_PROXY),
    logDir: env.LOG_DIR?.trim() || null,
    logKeepDays: Number.isFinite(keep) && keep > 0 ? keep : 0,
    dataDir: env.DATA_DIR?.trim() || null,
    publicOrigin: env.PUBLIC_ORIGIN?.trim().replace(/\/+$/, '') || null,
  };
}

/**
 * The visitor's address. Behind a proxy every connection comes from the proxy, which would put all players under one
 * limit; the proxy adds the real address as the LAST entry of X-Forwarded-For (earlier entries are whatever the
 * visitor sent, so they are never trusted).
 */
export function clientIp(
  socketAddress: string | undefined,
  forwardedFor: string | string[] | undefined,
  trustProxy: boolean,
): string {
  if (trustProxy && forwardedFor) {
    const raw = Array.isArray(forwardedFor) ? forwardedFor.join(',') : forwardedFor;
    const last = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .pop();
    if (last) return last;
  }
  return socketAddress ?? 'unknown';
}

/** Headers for a file from the built client: hashed assets are cached forever, the page itself is always rechecked. */
export function fileHeaders(urlPath: string, contentType: string): Record<string, string> {
  return {
    'content-type': contentType,
    'cache-control': urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
  };
}

/** Delete game logs older than `keepDays`. Returns how many went. Never throws: logs are a convenience. */
export function pruneLogs(dir: string, keepDays: number, now = Date.now()): number {
  if (keepDays <= 0) return 0;
  let gone = 0;
  try {
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      const p = join(dir, f);
      try {
        if (now - statSync(p).mtimeMs > keepDays * 86_400_000) {
          unlinkSync(p);
          gone++;
        }
      } catch {
        // a file vanishing under us is fine
      }
    }
  } catch {
    // no folder yet
  }
  return gone;
}
