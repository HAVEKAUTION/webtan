import { describe, expect, it } from 'vitest';
import { handleAdmin, importData, type AdminDeps } from './admin';
import { AccountStore } from './accounts/store';
import { BugReports, bugFrom } from './bugReports';
import { sqlFiles } from './files';
import type { HttpReq, HttpRes } from './http';
import { openDb } from './sqlite';

const TOKEN = 'x'.repeat(40);

function world() {
  const db = openDb(':memory:');
  const accounts = new AccountStore(db);
  const files = sqlFiles(db);
  const bugs = new BugReports(files, null);
  const deps: AdminDeps = { token: TOKEN, files, bugs, db };
  return { db, accounts, files, bugs, deps };
}

async function call(deps: AdminDeps, method: string, url: string, body?: unknown, token = TOKEN) {
  const req = { method, url, headers: { authorization: `Bearer ${token}` } } as unknown as HttpReq;
  const out = { status: 0, body: null as unknown };
  const res = {
    headersSent: false,
    writeHead(s: number) {
      out.status = s;
      return this;
    },
    end(b: string) {
      out.body = JSON.parse(b);
    },
  } as unknown as HttpRes;
  const handled = await handleAdmin(
    req,
    res,
    deps,
    async () => (body ?? null) as Record<string, unknown> | null,
  );
  return { handled, ...out };
}

describe("the owner's tools on the server (D245)", () => {
  it('only with the right token; absent without one', async () => {
    const { deps } = world();
    expect((await call(deps, 'GET', '/api/admin/list?folder=bugs', undefined, 'y'.repeat(40))).status).toBe(
      401,
    );
    expect((await call({ ...deps, token: undefined }, 'GET', '/api/admin/list?folder=bugs')).status).toBe(
      404,
    );
    expect((await call(deps, 'GET', '/api/tables')).handled).toBe(false);
  });

  it("leaves the owner's in-game panels to the account check (D266: they said Not allowed on Cloudflare)", async () => {
    const { deps } = world();
    for (const path of ['/api/admin/grants', '/api/admin/bugs', '/api/admin/reports', '/api/admin/flags'])
      expect((await call(deps, 'POST', path, {}, 'no-token')).handled).toBe(false);
  });

  it('lists and reads bug reports and logs, marks a report, never reads other files', async () => {
    const { deps, bugs, files } = world();
    const b = bugFrom({ text: 'stuck card' }, '', null, 5, '0123456789')!;
    bugs.add(b);
    files.append('logs/client-errors-2026-12-05.log', '{"message":"x"}');
    const list = await call(deps, 'GET', '/api/admin/list?folder=bugs');
    expect(list.body).toEqual([{ name: '0123456789.json', modified: expect.any(Number) }]);
    const one = await call(deps, 'GET', '/api/admin/file?name=bugs/0123456789.json');
    expect((one.body as { text: string }).text).toContain('stuck card');
    expect((await call(deps, 'GET', '/api/admin/file?name=logs/client-errors-2026-12-05.log')).status).toBe(
      200,
    );
    expect((await call(deps, 'GET', '/api/admin/file?name=../accounts.db')).status).toBe(400);
    expect((await call(deps, 'GET', '/api/admin/list?folder=.')).status).toBe(400);
    expect(
      (await call(deps, 'POST', '/api/admin/bug-status', { id: '0123456789', status: 'fixed' })).status,
    ).toBe(200);
    expect(bugs.get('0123456789')?.status).toBe('fixed');
  });

  it('imports the home server: rows (blobs included) and files, only into an empty server', () => {
    const home = world();
    const { account } = home.accounts.create('a1', 'Ann', {
      id: 'k1',
      publicKey: new Uint8Array([7, 8, 9]),
      counter: 3,
      transports: ['usb'],
    });
    const dump = (t: string) =>
      (home.db.prepare(`SELECT * FROM ${t}`).all() as Record<string, unknown>[]).map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => [
            k,
            v instanceof Uint8Array
              ? { $b64: btoa(String.fromCharCode(...v)) }
              : (v as string | number | null),
          ]),
        ),
      );
    const body = {
      tables: [
        { name: 'accounts', rows: dump('accounts') },
        { name: 'passkeys', rows: dump('passkeys') },
      ],
      files: { 'discord-server.json': '{"guildId":"1"}' },
    };
    const cloud = world();
    expect(importData(cloud.db, cloud.files, body)).toBeNull();
    expect(cloud.accounts.get('a1')?.friendCode).toBe(account.friendCode);
    expect(cloud.accounts.passkey('k1')?.publicKey).toEqual(new Uint8Array([7, 8, 9]));
    expect(cloud.files.read('discord-server.json')).toBe('{"guildId":"1"}');
    expect(importData(cloud.db, cloud.files, body)).toMatch(/already has accounts/);
    expect(
      importData(world().db, cloud.files, { tables: [{ name: 'x; DROP', rows: [] }], files: {} }),
    ).toMatch(/Bad table/);
  });
});

describe('finding and moving accounts with the token (D266)', () => {
  it('finds accounts by name and moves one onto another', async () => {
    const { deps, accounts } = world();
    const d = { ...deps, accounts };
    const old = accounts.create('acc-old', 'Ria', {
      id: 'k',
      publicKey: new Uint8Array([1]),
      counter: 0,
      transports: [],
    }).account;
    const fresh = accounts.discordAccount('42', 'Ria');
    accounts.grant('acc-old', 'bugHunter');
    const found = (await call(d, 'GET', '/api/admin/accounts?name=ri')).body as {
      friendCode: string;
      discord: number;
      passkeys: number;
      grants: string[];
    }[];
    expect(found).toHaveLength(2);
    expect(found[0]).toMatchObject({
      friendCode: old.friendCode,
      passkeys: 1,
      discord: 0,
      grants: ['bugHunter'],
    });
    expect(found[1]).toMatchObject({ friendCode: fresh.friendCode, discord: 1 });
    expect(found[0]).not.toHaveProperty('id');
    const r = await call(d, 'POST', '/api/admin/move-account', {
      from: old.friendCode,
      to: fresh.friendCode,
    });
    expect(r.body).toEqual({ ok: true, moved: 1 });
    expect(accounts.grantsOf(fresh.id)).toEqual(['bugHunter']);
    expect((await call(d, 'GET', '/api/admin/accounts?name=ri', undefined, 'bad'.repeat(14))).status).toBe(
      401,
    );
  });
});
