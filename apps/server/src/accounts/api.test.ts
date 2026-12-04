import { openDb } from '../sqlite';
import { createServer, type Server } from 'node:http';
import { fromNode } from '../http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountApi, COOKIE } from './api';
import { AccountStore, newAccountId } from './store';
import { Friends } from './friends';
import { Activity } from '../activity';

let server: Server;
let base = '';
let store: AccountStore;
let friends: Friends;

beforeAll(async () => {
  store = new AccountStore(openDb(':memory:'));
  friends = new Friends(store.db);
  const api = new AccountApi();
  server = createServer((req, res) => {
    void api
      .handle(fromNode(req, req.url ?? '/'), res, {
        store,
        ip: req.socket.remoteAddress ?? 'x',
        trustProxy: false,
        publicOrigin: null,
        friends,
        activity: new Activity(),
        playing: () => 0,
      })
      .then((ok) => !ok && res.writeHead(404).end());
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  store.close();
});

async function post(path: string, body: unknown, opts: { origin?: string; cookie?: string } = {}) {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: opts.origin ?? base,
      ...(opts.cookie ? { cookie: opts.cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  const setCookie = r.headers.get('set-cookie') ?? '';
  return { status: r.status, body: (await r.json()) as Record<string, unknown>, setCookie };
}
const sid = (setCookie: string) => `${COOKIE}=${/webtan_sid=([^;]*)/.exec(setCookie)![1]}`;

function signedUp(name = 'Sam') {
  const id = newAccountId();
  const { recoveryCode } = store.create(id, name, {
    id: `key-${id}`,
    publicKey: new Uint8Array([1]),
    counter: 0,
    transports: [],
  });
  return { id, recoveryCode, cookie: `${COOKIE}=${store.startSession(id)}` };
}

describe('account endpoints are safe (owner: very safe, secure)', () => {
  it('nobody signed in: /api/me says so', async () => {
    const r = await fetch(`${base}/api/me`);
    expect(await r.json()).toEqual({ account: null });
  });

  it('inside Discord the session comes as a Bearer header (D137); a made-up token is nobody', async () => {
    const a = store.discordAccount('77777', 'Disco');
    const token = store.startSession(a.id);
    const me = async (auth: string) =>
      (
        (await (await fetch(`${base}/api/me`, { headers: { authorization: auth } })).json()) as {
          account: { name: string } | null;
        }
      ).account;
    expect((await me(`Bearer ${token}`))?.name).toBe('Disco');
    expect(await me('Bearer not-a-real-session-token')).toBeNull();
  });

  it("a player's public card shows their showcase and server-counted progress, never their game history (D144, D162)", async () => {
    const { id } = signedUp('Carded');
    store.setProfile(id, {
      v: 1,
      updated: 1,
      color: 2,
      showcase: { showcase: { title: 'Island hopper' }, claimed: [] },
      progress: {
        version: 1,
        xp: 1200,
        shells: 40,
        stats: { played: 3 },
        achievements: { a: 'x' },
        counted: ['g1'],
      },
    });
    // what the device uploaded is ignored for level and stats (D162): only what the server counted shows
    store.setServerProgress(id, {
      version: 1,
      xp: 300,
      shells: 9,
      stats: { played: 1 },
      achievements: {},
      counted: ['g9'],
    });
    const code = store.get(id)!.friendCode;
    const r = (await (await fetch(`${base}/api/players/${code}`)).json()) as {
      name: string;
      card: { color: number; progress: { xp: number; counted: unknown[]; shells: number } };
    };
    expect(r.name).toBe('Carded');
    expect(r.card.color).toBe(2);
    expect(r.card.progress.xp).toBe(300);
    expect(r.card.progress.counted).toEqual([]);
    expect(r.card.progress.shells).toBe(0);
    expect((await fetch(`${base}/api/players/NOPE0000`)).status).toBe(404);
  });

  it('refuses requests from other sites and non-JSON bodies', async () => {
    expect((await post('/api/auth/login/options', {}, { origin: 'https://evil.example' })).status).toBe(403);
    const r = await fetch(`${base}/api/auth/login/options`, {
      method: 'POST',
      headers: { origin: base, 'content-type': 'text/plain' },
      body: '{}',
    });
    expect(r.status).toBe(415);
  });

  it('signing up needs the 13+ tick and a friendly name; then gives passkey options', async () => {
    expect((await post('/api/auth/register/options', { name: 'Sam' })).status).toBe(400);
    const rude = await post('/api/auth/register/options', { name: 'sh1tlord', adult: true });
    expect(rude.status).toBe(400);
    const ok = await post('/api/auth/register/options', { name: 'Sam', adult: true });
    expect(ok.status).toBe(200);
    expect(ok.body.flowId).toBeTypeOf('string');
    expect((ok.body.options as { rp: { id: string } }).rp.id).toBe('127.0.0.1');
  });

  it('a made-up passkey answer is refused', async () => {
    const o = await post('/api/auth/login/options', {});
    const r = await post('/api/auth/login/verify', { flowId: o.body.flowId, response: { id: 'nope' } });
    expect(r.status).toBe(400);
    // and the flow can't be reused
    expect((await post('/api/auth/login/verify', { flowId: o.body.flowId, response: {} })).status).toBe(400);
  });

  it('recovery signs you in, sets an HttpOnly cookie, ends old sessions and gives a fresh code', async () => {
    const a = signedUp();
    const r = await post('/api/auth/recover', { code: a.recoveryCode });
    expect(r.status).toBe(200);
    expect(r.setCookie).toMatch(/HttpOnly/);
    expect(r.setCookie).toMatch(/SameSite=Lax/);
    expect(r.body.recoveryCode).not.toBe(a.recoveryCode);
    const me = await fetch(`${base}/api/me`, { headers: { cookie: a.cookie } });
    expect(((await me.json()) as { account: unknown }).account).toBeNull();
    const fresh = await fetch(`${base}/api/me`, { headers: { cookie: sid(r.setCookie) } });
    expect(((await fresh.json()) as { account: { name: string } }).account.name).toBe('Sam');
  });

  it('renaming and saving a profile need you signed in, and are checked', async () => {
    const a = signedUp('Ann');
    expect((await post('/api/account/name', { name: 'Bea' })).status).toBe(401);
    expect((await post('/api/account/name', { name: 'Admin' }, { cookie: a.cookie })).status).toBe(400);
    expect(
      (await post('/api/account/name', { name: 'Bea' }, { cookie: a.cookie })).body.account,
    ).toMatchObject({
      name: 'Bea',
    });
    expect((await post('/api/profile', { profile: [] }, { cookie: a.cookie })).status).toBe(400);
    const big = { x: 'y'.repeat(20_000) };
    expect((await post('/api/profile', { profile: big }, { cookie: a.cookie })).status).toBe(400);
    expect((await post('/api/profile', { profile: { level: 3 } }, { cookie: a.cookie })).status).toBe(200);
    expect(store.get(a.id)!.profile).toEqual({ level: 3 });
  });

  it('deleting needs DELETE typed, then removes the account and signs you out', async () => {
    const a = signedUp('Cat');
    expect((await post('/api/account/delete', {}, { cookie: a.cookie })).status).toBe(400);
    const r = await post('/api/account/delete', { confirm: 'DELETE' }, { cookie: a.cookie });
    expect(r.status).toBe(200);
    expect(r.setCookie).toMatch(/Max-Age=0/);
    expect(store.get(a.id)).toBeNull();
  });

  it('sign out everywhere ends every session', async () => {
    const a = signedUp('Dee');
    const other = `${COOKIE}=${store.startSession(a.id)}`;
    await post('/api/auth/logout', { everywhere: true }, { cookie: a.cookie });
    expect(store.session(other.split('=')[1])).toBeNull();
  });

  it('recovery attempts are limited per address', async () => {
    let last = 0;
    for (let i = 0; i < 8; i++) last = (await post('/api/auth/recover', { code: 'AAAA-BBBB' })).status;
    expect(last).toBe(429);
  });
});
