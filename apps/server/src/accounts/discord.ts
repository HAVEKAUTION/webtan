/**
 * Sign in with Discord, for Webtan running as a Discord Activity (docs/DISCORD.md, O2). The page asks Discord for a
 * one-time code (SDK `authorize`), sends it here, and we swap it for an access token using the client secret, which
 * never leaves the server. We look up who that is (scope `identify`: id and display name only), sign them in to a
 * Webtan account linked to their Discord id (made on first visit), and hand back:
 * - the access token, which the page gives to the SDK (`authenticate`);
 * - a Webtan session token, which the page sends when it joins a table. Discord runs the game in a frame where
 *   cookies may be blocked, so the session travels in the hello message instead.
 *
 * Switched on by DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in the server's environment; without them these routes
 * answer 404 and nothing else changes.
 */
import { randomBytes } from 'node:crypto';
import type { HttpReq, HttpRes } from '../http';
import { readCookie, sessionCookie } from './api';
import { PerKeyLimit } from '../rateLimit';
import type { AccountStore } from './store';

export interface DiscordConfig {
  clientId: string;
  clientSecret: string;
}

export function readDiscordConfig(env: Record<string, string | undefined>): DiscordConfig | null {
  const clientId = env.DISCORD_CLIENT_ID?.trim();
  const clientSecret = env.DISCORD_CLIENT_SECRET?.trim();
  return clientId && clientSecret && /^\d{5,30}$/.test(clientId) ? { clientId, clientSecret } : null;
}

/** The address Discord serves an Activity from (its proxy): the only other page allowed to call us. */
export const discordOrigin = (clientId: string) => `https://${clientId}.discordsays.com`;

type Fetch = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{
  ok: boolean;
  json(): Promise<unknown>;
}>;

const API = 'https://discord.com/api';

export class DiscordAuth {
  private limit = new PerKeyLimit(20, 10 * 60_000);

  constructor(
    private config: DiscordConfig | null,
    private store: AccountStore,
    private cleanName: (raw: string) => string,
    // never `fetch` itself: called as this.http(...), Cloudflare refuses it ("Illegal invocation"), which showed as
    // "Could not reach Discord" on every sign-in there (D248)
    private http: Fetch = ((url: string, init?: RequestInit) => fetch(url, init)) as unknown as Fetch,
    /** The website's own origin for a request (for Discord sign-in on the website, D160). */
    private siteOrigin: (req: HttpReq) => string = (req) => `https://${req.headers.host ?? ''}`,
  ) {}

  /** Handles /api/discord/...; false when the path isn't ours. */
  async handle(req: HttpReq, res: HttpRes, ip: string, body: () => Promise<unknown>): Promise<boolean> {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (!path.startsWith('/api/discord/')) return false;
    const send = (status: number, value: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    const c = this.config;
    if (!c) return (send(404, { error: 'Discord is not set up on this server.' }), true);
    if (req.method === 'GET' && path === '/api/discord/config')
      return (send(200, { clientId: c.clientId }), true);
    if (req.method === 'GET' && (path === '/api/discord/login' || path === '/api/discord/callback'))
      return (await this.web(req, res, ip, path), true);
    if (req.method !== 'POST' || path !== '/api/discord/token')
      return (send(404, { error: 'Not found.' }), true);
    // Pages elsewhere may not sign people in this way. Discord's proxy may pass the Activity's origin, or none
    // (found live, 2026-12-01: the strict check refused real sign-ins). A code only works for our app anyway.
    const origin = req.headers.origin;
    if (
      origin &&
      origin !== discordOrigin(c.clientId) &&
      !/^https:\/\/[\w-]+\.discordsays\.com$/.test(origin)
    )
      return (send(403, { error: 'Wrong origin.' }), true);
    if (!this.limit.take(ip)) return (send(429, { error: 'Too many tries. Wait a few minutes.' }), true);
    const b = (await body()) as { code?: unknown } | null;
    const code = typeof b?.code === 'string' && b.code.length < 200 ? b.code : null;
    if (!code) return (send(400, { error: 'Bad request.' }), true);
    try {
      const r = await this.signIn(code);
      if (!r) return (send(401, { error: 'Discord did not accept the sign-in. Try again.' }), true);
      send(200, r);
    } catch (e) {
      console.error('Discord sign-in failed:', e);
      send(502, { error: 'Could not reach Discord. Try again in a moment.' });
    }
    return true;
  }

  /**
   * "Sign in with Discord" on the website (D160): the same Discord account as inside Discord, so one identity on
   * the website and in Discord, on computer and phone. A normal OAuth round trip: /login sends the browser to
   * Discord with a one-time state (kept in a short cookie, so another site can't finish a sign-in for you),
   * Discord sends it back to /callback, and we set the usual sign-in cookie.
   */
  private async web(req: HttpReq, res: HttpRes, ip: string, path: string) {
    const c = this.config!;
    const origin = this.siteOrigin(req);
    const secure = origin.startsWith('https:');
    const redirectUri = `${origin}/api/discord/callback`;
    const stateCookie = (v: string, age: number) =>
      `webtan_dstate=${v}; Path=/api/discord; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}; Max-Age=${age}`;
    const go = (to: string, cookies: string[]) => {
      res.writeHead(302, { location: to, 'set-cookie': cookies, 'cache-control': 'no-store' });
      res.end();
    };
    if (path === '/api/discord/login') {
      const state = randomBytes(16).toString('hex');
      const q = new URLSearchParams({
        client_id: c.clientId,
        response_type: 'code',
        scope: 'identify',
        redirect_uri: redirectUri,
        state,
        prompt: 'none',
      });
      return go(`https://discord.com/oauth2/authorize?${q}`, [stateCookie(state, 600)]);
    }
    const url = new URL(req.url ?? '/', 'http://x');
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const expected = readCookie(req, 'webtan_dstate');
    const clear = stateCookie('', 0);
    if (!code || code.length > 200 || !state || !expected || state !== expected)
      return go('/?signin=failed', [clear]);
    if (!this.limit.take(ip)) return go('/?signin=busy', [clear]);
    try {
      const r = await this.signIn(code, redirectUri);
      if (!r) return go('/?signin=failed', [clear]);
      return go('/?signin=discord', [clear, sessionCookie(r.session, secure)]);
    } catch (e) {
      console.error('Discord sign-in (website) failed:', e);
      return go('/?signin=unreachable', [clear]);
    }
  }

  /** Swap the code, find the Discord user, sign them in to their linked Webtan account. */
  async signIn(
    code: string,
    redirectUri?: string,
  ): Promise<{ access_token: string; session: string; name: string } | null> {
    const c = this.config!;
    const t = await this.http(`${API}/oauth2/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: c.clientId,
        client_secret: c.clientSecret,
        grant_type: 'authorization_code',
        code,
        ...(redirectUri ? { redirect_uri: redirectUri } : {}),
      }).toString(),
    });
    if (!t.ok) return null;
    const access = ((await t.json()) as { access_token?: unknown }).access_token;
    if (typeof access !== 'string') return null;
    const u = await this.http(`${API}/users/@me`, { headers: { authorization: `Bearer ${access}` } });
    if (!u.ok) return null;
    const user = (await u.json()) as { id?: unknown; global_name?: unknown; username?: unknown };
    if (typeof user.id !== 'string' || !/^\d{5,30}$/.test(user.id)) return null;
    const shown = typeof user.global_name === 'string' && user.global_name ? user.global_name : user.username;
    const account = this.store.discordAccount(user.id, this.cleanName(String(shown ?? '')));
    return { access_token: access, session: this.store.startSession(account.id), name: account.name };
  }
}
