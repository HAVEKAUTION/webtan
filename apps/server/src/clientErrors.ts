/**
 * Browser error reports (RELEASE_PLAN 2.3, D168): when the game crashes on someone's screen, their page sends the
 * error here and it is written to logs/client-errors-YYYY-MM-DD.log, so we see crashes before players have to
 * report them. No personal data: no address, no account, no name; just the error text, where it happened, the
 * app version and the browser family. Rate-limited per address so it can't be used to fill the disk.
 */
import { appendFile } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { PerKeyLimit } from './rateLimit';

const limit = new PerKeyLimit(20, 60 * 60_000);
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

/** The browser family only (never the full user-agent string). */
export function browserFamily(ua: string): string {
  if (/Discord/i.test(ua)) return 'discord';
  if (/Edg\//.test(ua)) return 'edge';
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/CriOS|Chrome\//.test(ua)) return /Mobile/.test(ua) ? 'chrome-mobile' : 'chrome';
  if (/Safari\//.test(ua)) return /Mobile/.test(ua) ? 'safari-mobile' : 'safari';
  return 'other';
}

export function clientErrorLine(body: unknown, ua: string, now = new Date()): string | null {
  const b = body as Record<string, unknown> | null;
  const message = clip(b?.message, 500);
  if (!message) return null;
  return JSON.stringify({
    at: now.toISOString(),
    message,
    stack: clip(b?.stack, 2000),
    where: clip(b?.where, 100),
    version: clip(b?.version, 40),
    browser: browserFamily(ua),
  });
}

/**
 * A content-security-policy report (D244) as a browser-error line: which rule, and only the origin of what it
 * would have blocked (never a full address, which could carry a table code or a token).
 */
export function cspLine(body: unknown, ua: string, now = new Date()): string | null {
  const raw = Array.isArray(body) ? (body[0] as Record<string, unknown> | undefined)?.body : body;
  const r = ((raw as Record<string, unknown> | null)?.['csp-report'] ?? raw) as Record<
    string,
    unknown
  > | null;
  const directive = clip(
    r?.['effective-directive'] ?? r?.['violated-directive'] ?? r?.effectiveDirective,
    60,
  );
  if (!directive) return null;
  const blocked = String(r?.['blocked-uri'] ?? r?.blockedURL ?? '');
  let what = blocked.slice(0, 20);
  try {
    what = new URL(blocked).origin;
  } catch {
    /* 'inline', 'eval', 'data' and the like */
  }
  return JSON.stringify({
    at: now.toISOString(),
    message: `CSP would block ${directive}: ${what || 'unknown'}`,
    stack: '',
    where: 'csp',
    version: '',
    browser: browserFamily(ua),
  });
}

export async function handleClientError(
  req: IncomingMessage,
  res: ServerResponse,
  ip: string,
  logDir: string,
  body: () => Promise<unknown>,
): Promise<boolean> {
  const csp = req.url === '/api/csp-report';
  if (req.method !== 'POST' || (req.url !== '/api/client-error' && !csp)) return false;
  const done = (status: number) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end('{}');
  };
  if (!limit.take(ip)) return (done(429), true);
  const ua = String(req.headers['user-agent'] ?? '');
  const data = await body().catch(() => null);
  const line = csp ? cspLine(data, ua) : clientErrorLine(data, ua);
  if (!line) return (done(400), true);
  const day = new Date().toISOString().slice(0, 10);
  appendFile(join(logDir, `client-errors-${day}.log`), line + '\n', () => {});
  done(200);
  return true;
}
