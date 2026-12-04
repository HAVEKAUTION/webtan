import { openDb } from '../sqlite';
import { describe, expect, it } from 'vitest';
import type { HttpReq, HttpRes } from '../http';
import { DiscordAuth, discordOrigin, readDiscordConfig } from './discord';
import { AccountStore } from './store';
import { Rooms } from '../rooms';

const config = { clientId: '123456789012', clientSecret: 'shh' };

/** A pretend Discord: code "good" belongs to user 555 "Jim". */
function fakeDiscord(user = { id: '55555', global_name: 'Jim', username: 'jim' }) {
  const calls: string[] = [];
  const http = async (url: string, init?: { body?: string; headers?: Record<string, string> }) => {
    calls.push(url);
    if (url.endsWith('/oauth2/token')) {
      const ok = String(init?.body).includes('code=good') && String(init?.body).includes('client_secret=shh');
      return { ok, json: async () => ({ access_token: 'tok-1' }) };
    }
    const ok = init?.headers?.authorization === 'Bearer tok-1';
    return { ok, json: async () => user };
  };
  return { http, calls };
}

function call(auth: DiscordAuth, method: string, url: string, origin?: string, body?: unknown) {
  const req = { method, url, headers: origin ? { origin } : {} } as unknown as HttpReq;
  const out: { status: number; body: unknown } = { status: 0, body: null };
  const res = {
    writeHead: (s: number) => (out.status = s),
    end: (b: string) => (out.body = JSON.parse(b)),
  } as unknown as HttpRes;
  return auth.handle(req, res, '1.2.3.4', async () => body ?? null).then((handled) => ({ handled, ...out }));
}

describe('Discord sign-in (docs/DISCORD.md O2)', () => {
  it('is off unless both the client id and secret are set', async () => {
    expect(readDiscordConfig({})).toBeNull();
    expect(readDiscordConfig({ DISCORD_CLIENT_ID: '123456789012' })).toBeNull();
    expect(
      readDiscordConfig({ DISCORD_CLIENT_ID: '123456789012', DISCORD_CLIENT_SECRET: 'x' }),
    ).not.toBeNull();
    const off = new DiscordAuth(null, new AccountStore(openDb(':memory:')), (n) => n);
    expect((await call(off, 'GET', '/api/discord/config')).status).toBe(404);
    expect((await call(off, 'GET', '/api/me')).handled).toBe(false);
  });

  it('a good code signs in to an account linked to the Discord user, the same one every time', async () => {
    const store = new AccountStore(openDb(':memory:'));
    const auth = new DiscordAuth(config, store, (n) => n, fakeDiscord().http);
    expect((await call(auth, 'GET', '/api/discord/config')).body).toEqual({ clientId: config.clientId });
    const a = await call(auth, 'POST', '/api/discord/token', discordOrigin(config.clientId), {
      code: 'good',
    });
    expect(a.status).toBe(200);
    const body = a.body as { access_token: string; session: string; name: string };
    expect(body.access_token).toBe('tok-1');
    expect(body.name).toBe('Jim');
    const who = store.session(body.session)!;
    expect(who.name).toBe('Jim');
    const again = await call(auth, 'POST', '/api/discord/token', discordOrigin(config.clientId), {
      code: 'good',
    });
    expect(store.session((again.body as { session: string }).session)!.id).toBe(who.id);
  });

  it('refuses other pages, bad codes and the client secret never leaves the server', async () => {
    const store = new AccountStore(openDb(':memory:'));
    const auth = new DiscordAuth(config, store, (n) => n, fakeDiscord().http);
    expect(
      (await call(auth, 'POST', '/api/discord/token', 'https://evil.example', { code: 'good' })).status,
    ).toBe(403);
    // Discord's proxy may drop the origin: still fine
    expect((await call(auth, 'POST', '/api/discord/token', undefined, { code: 'good' })).status).toBe(200);
    expect(
      (await call(auth, 'POST', '/api/discord/token', discordOrigin(config.clientId), { code: 'bad' }))
        .status,
    ).toBe(401);
    expect((await call(auth, 'POST', '/api/discord/token', discordOrigin(config.clientId), {})).status).toBe(
      400,
    );
    expect(JSON.stringify((await call(auth, 'GET', '/api/discord/config')).body)).not.toContain('shh');
  });

  it('a Discord name change follows them', () => {
    const store = new AccountStore(openDb(':memory:'));
    const a = store.discordAccount('55555', 'Jim');
    expect(store.discordAccount('55555', 'Jimbo').id).toBe(a.id);
    expect(store.get(a.id)!.name).toBe('Jimbo');
  });

  it('everyone in one Activity gets the same table; another Activity gets its own', () => {
    const rooms = new Rooms(() => {});
    const one = rooms.forInstance('i-1')!;
    expect(rooms.forInstance('i-1')!.code).toBe(one.code);
    expect(rooms.forInstance('i-2')!.code).not.toBe(one.code);
    rooms.dispose();
  });
});

describe('Sign in with Discord on the website (D160)', () => {
  function web(auth: DiscordAuth, url: string, cookie?: string) {
    const req = {
      method: 'GET',
      url,
      headers: { host: 'game.example', ...(cookie ? { cookie } : {}) },
    } as unknown as HttpReq;
    const out: { status: number; headers: Record<string, string | string[]> } = { status: 0, headers: {} };
    const res = {
      writeHead: (s: number, h: Record<string, string | string[]>) => ((out.status = s), (out.headers = h)),
      end: () => {},
    } as unknown as HttpRes;
    return auth.handle(req, res, '1.2.3.4', async () => null).then(() => out);
  }

  it('sends the browser to Discord with a one-time state, then signs in to the same Discord account', async () => {
    const store = new AccountStore(openDb(':memory:'));
    const fake = fakeDiscord();
    const tokenBodies: string[] = [];
    const http: typeof fake.http = async (url, init) => {
      if (url.endsWith('/oauth2/token')) tokenBodies.push(String(init?.body));
      return fake.http(url, init);
    };
    const auth = new DiscordAuth(
      config,
      store,
      (n) => n,
      http,
      () => 'https://game.example',
    );
    const go = await web(auth, '/api/discord/login');
    expect(go.status).toBe(302);
    const to = new URL(String(go.headers.location));
    expect(to.origin).toBe('https://discord.com');
    expect(to.searchParams.get('redirect_uri')).toBe('https://game.example/api/discord/callback');
    const state = to.searchParams.get('state')!;
    expect(String(go.headers['set-cookie'])).toContain(`webtan_dstate=${state}`);

    const back = await web(auth, `/api/discord/callback?code=good&state=${state}`, `webtan_dstate=${state}`);
    expect(back.status).toBe(302);
    expect(back.headers.location).toBe('/?signin=discord');
    const sid = /webtan_sid=([^;]+)/.exec(String(back.headers['set-cookie']))![1]!;
    expect(store.session(sid)!.name).toBe('Jim');
    expect(tokenBodies[0]).toContain('redirect_uri=');
    // the same Discord user as inside Discord: one account
    const inDiscord = await auth.signIn('good');
    expect(store.session(inDiscord!.session)!.id).toBe(store.session(sid)!.id);
  });

  it('refuses a sign-in this browser did not start (missing or wrong state)', async () => {
    const auth = new DiscordAuth(config, new AccountStore(openDb(':memory:')), (n) => n, fakeDiscord().http);
    const none = await web(auth, '/api/discord/callback?code=good&state=abc');
    expect(none.headers.location).toBe('/?signin=failed');
    expect(String(none.headers['set-cookie'])).not.toContain('webtan_sid=');
    const wrong = await web(auth, '/api/discord/callback?code=good&state=abc', 'webtan_dstate=xyz');
    expect(wrong.headers.location).toBe('/?signin=failed');
  });
});

describe('Discord sign-in on Cloudflare (D248)', () => {
  it('calls fetch the way Cloudflare allows (never as a method of the sign-in object)', async () => {
    const real = globalThis.fetch;
    let called = 0;
    // Cloudflare's fetch throws "Illegal invocation" when called with another object as `this`
    globalThis.fetch = function (this: unknown) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      called++;
      return Promise.resolve(new Response('{}', { status: 400 }));
    } as typeof fetch;
    try {
      const auth = new DiscordAuth(config, new AccountStore(openDb(':memory:')), (n) => n);
      expect(await auth.signIn('bogus')).toBeNull(); // Discord said no: not "could not reach Discord"
      expect(called).toBe(1);
    } finally {
      globalThis.fetch = real;
    }
  });
});
