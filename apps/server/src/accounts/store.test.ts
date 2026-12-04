import { openDb } from '../sqlite';
import { describe, expect, it } from 'vitest';
import { AccountStore, SESSION_DAYS, newAccountId, sha, isGivableGrant } from './store';
import { publicCard } from './api';

const key = (id = 'cred-1') => ({
  id,
  publicKey: new Uint8Array([1, 2, 3]),
  counter: 0,
  transports: ['internal'],
});

describe('account store (owner: accounts must be very safe)', () => {
  it('creates an account with a friend code, a passkey and a one-time recovery code', () => {
    const s = new AccountStore(openDb(':memory:'));
    const id = newAccountId();
    const { account, recoveryCode } = s.create(id, 'Sam', key());
    expect(account.friendCode).toMatch(/^[A-Z2-9]{8}$/);
    expect(recoveryCode).toMatch(/^([A-Z2-9]{4}-){4}[A-Z2-9]{4}$/);
    expect(s.passkeysOf(id)).toHaveLength(1);
    expect(s.passkey('cred-1')!.publicKey).toEqual(new Uint8Array([1, 2, 3]));
    expect(s.byFriendCode(account.friendCode.toLowerCase())!.id).toBe(id);
  });

  it('sessions: only a fingerprint is stored; expired ones stop working', () => {
    let t = 1_000;
    const s = new AccountStore(openDb(':memory:'), () => t);
    const id = newAccountId();
    s.create(id, 'Sam', key());
    const tok = s.startSession(id);
    expect(s.session(tok)!.id).toBe(id);
    expect(s.session('nonsense')).toBeNull();
    expect(s.session(sha(tok))).toBeNull(); // the stored fingerprint is not itself a token
    t += SESSION_DAYS * 86_400_000 + 1;
    expect(s.session(tok)).toBeNull();
  });

  it('a recovery code works once, typed loosely, and is replaced', () => {
    const s = new AccountStore(openDb(':memory:'));
    const id = newAccountId();
    const { recoveryCode } = s.create(id, 'Sam', key());
    const loose = recoveryCode.toLowerCase().replace(/-/g, ' ');
    const r = s.recover(loose)!;
    expect(r.account.id).toBe(id);
    expect(r.recoveryCode).not.toBe(recoveryCode);
    expect(s.recover(recoveryCode)).toBeNull();
    expect(s.recover(r.recoveryCode)!.account.id).toBe(id);
  });

  it('deleting an account removes its passkeys and sessions too', () => {
    const s = new AccountStore(openDb(':memory:'));
    const id = newAccountId();
    s.create(id, 'Sam', key());
    const tok = s.startSession(id);
    s.delete(id);
    expect(s.get(id)).toBeNull();
    expect(s.passkey('cred-1')).toBeNull();
    expect(s.session(tok)).toBeNull();
  });

  it('sign out everywhere ends every session', () => {
    const s = new AccountStore(openDb(':memory:'));
    const id = newAccountId();
    s.create(id, 'Sam', key());
    const a = s.startSession(id);
    const b = s.startSession(id);
    s.endAllSessions(id);
    expect(s.session(a)).toBeNull();
    expect(s.session(b)).toBeNull();
  });
});

describe('account backups (D138)', () => {
  it('copies every account into a dated file and keeps only the last few days', async () => {
    const { mkdtempSync, readdirSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    let t = Date.UTC(2026, 11, 1);
    const s = new AccountStore(openDb(':memory:'), () => t);
    s.discordAccount('12345', 'Backed');
    const dir = mkdtempSync(join(tmpdir(), 'webtan-bk-'));
    for (let d = 0; d < 4; d++, t += 86_400_000) s.backup(dir, 3);
    expect(readdirSync(dir).sort()).toEqual([
      'accounts-2026-12-02.db',
      'accounts-2026-12-03.db',
      'accounts-2026-12-04.db',
    ]);
    const copy = new AccountStore(openDb(join(dir, 'accounts-2026-12-04.db')));
    expect(copy.discordAccount('12345', 'Backed').name).toBe('Backed');
    copy.close();
    s.close();
  });
});

describe('server-counted progress (D162)', () => {
  it('is stored per account, and a player card never shows the level a device uploaded', () => {
    const store = new AccountStore(openDb(':memory:'));
    const a = store.create(newAccountId(), 'Sam', key()).account;
    expect(store.serverProgress(a.id)).toBeNull();
    store.setServerProgress(a.id, { version: 1, xp: 250, stats: { played: 2 }, achievements: {} });
    expect((store.serverProgress(a.id) as { xp: number }).xp).toBe(250);
    const faked = { color: 2, progress: { xp: 999999, stats: { wins: 500 }, achievements: { all: 'x' } } };
    const card = publicCard(faked, store.serverProgress(a.id)) as { progress: { xp: number } };
    expect(card.progress.xp).toBe(250);
    expect((publicCard(faked, null) as { progress: unknown }).progress).toBeNull();
  });

  it('granted rewards (D185): only known ones, once each, shown on the public card, gone with the account', () => {
    const s = new AccountStore(openDb(':memory:'));
    const id = newAccountId();
    const { account } = s.create(id, 'Sam', key());
    expect(s.grantsOf(id)).toEqual([]);
    expect(s.grant(id, 'founder', 'closed beta')).toBe(true);
    expect(s.grant(id, 'founder')).toBe(false);
    s.grant(id, 'bugHunter', 'bug 1');
    expect(s.grantsOf(id).sort()).toEqual(['bugHunter', 'founder']);
    expect(s.allGrants()).toHaveLength(2);
    expect(s.allGrants()[0]).toMatchObject({ name: 'Sam', friendCode: account.friendCode });
    expect(publicCard({ color: 1 }, null, s.grantsOf(id))).toMatchObject({
      grants: expect.arrayContaining(['founder']),
    });
    s.revoke(id, 'founder');
    expect(s.grantsOf(id)).toEqual(['bugHunter']);
    // the makers' grant is kept and sent, but no panel can hand it out
    s.grant(id, 'maker', 'made the game');
    expect(s.grantsOf(id)).toContain('maker');
    expect(isGivableGrant('maker')).toBe(false);
    expect(isGivableGrant('bugHunter')).toBe(true);
    s.delete(id);
    expect(s.allGrants()).toEqual([]);
  });

  it('a public card shows the tutorial achievement from the device, and nothing else the device claims (D191)', () => {
    const profile = { progress: { achievements: { graduate: '2026-12-04', champion: '2026-12-04' } } };
    const card = publicCard(profile, { xp: 10, achievements: { firstWin: 'x' } }) as {
      progress: { achievements: Record<string, string> };
    };
    expect(card.progress.achievements).toEqual({ graduate: '2026-12-04', firstWin: 'x' });
    const before = publicCard(profile, null) as { progress: { achievements: Record<string, string> } };
    expect(before.progress.achievements).toEqual({ graduate: '2026-12-04' });
  });
});
