import { openDb } from '../sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AccountStore } from '../accounts/store';
import { LinkCodes } from './linkCodes';
import { linkAnswer } from './wire';

describe('/link: a passkey account joins its Discord (D243)', () => {
  it('codes work once, for ten minutes, typed in any case', () => {
    let now = 0;
    const codes = new LinkCodes(() => now);
    const c = codes.issue('acc1');
    expect(c).toMatch(/^[A-Z2-9]{6}$/);
    expect(codes.take(c.toLowerCase())).toBe('acc1');
    expect(codes.take(c)).toBeNull();
    const d = codes.issue('acc1');
    now = 10 * 60_000 + 1;
    expect(codes.take(d)).toBeNull();
    const e = codes.issue('acc2');
    expect(codes.issue('acc2')).not.toBe(e); // a new code replaces the old one
    expect(codes.take(e)).toBeNull();
  });

  it('links, then refuses a Discord that has its own account or an account already linked', () => {
    const store = new AccountStore(openDb(join(mkdtempSync(join(tmpdir(), 'webtan-link-')), 'a.db')));
    const passkey = store.discordAccount('tmp', 'x'); // any account to link to
    store.db.prepare('DELETE FROM discord_links').run();
    const codes = new LinkCodes();
    const bot = { syncRoles: () => Promise.resolve() };
    expect(linkAnswer(store, codes, bot, 'd1', 'nope')).toMatch(/not right/);
    expect(linkAnswer(store, codes, bot, 'd1', codes.issue(passkey.id))).toMatch(/^Linked/);
    expect(store.linkedAccount('d1')?.id).toBe(passkey.id);
    expect(linkAnswer(store, codes, bot, 'd1', codes.issue(passkey.id))).toMatch(/Already linked/);
    expect(linkAnswer(store, codes, bot, 'd2', codes.issue(passkey.id))).toMatch(/another Discord/);
    store.discordAccount('d3', 'Own');
    expect(linkAnswer(store, codes, bot, 'd3', codes.issue(passkey.id))).toMatch(/its own Webtan account/);
  });
});
