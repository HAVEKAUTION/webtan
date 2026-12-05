/**
 * Accounts on the server (owner 2026-12-01: "allow for an account, ensure that this is very safe, secure").
 * SQLite built into Node, one file in DATA_DIR. What is stored, and only this (About > Privacy says the same):
 * - accounts: id, display name, friend code, profile JSON, created date, a SHA-256 fingerprint of the recovery code;
 * - passkeys: public key, counter, transports (a public key cannot sign anyone in by itself);
 * - sessions: a SHA-256 fingerprint of each sign-in token, with its expiry. The token itself only lives in the
 *   player's cookie, so a copy of this database cannot be used to sign in as anyone.
 * No passwords, emails, addresses or payment details, ever.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Db } from '../db';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const SESSION_DAYS = 90;
const DAY = 86_400_000;

/** Rewards only the server can give (D185): Founding Tester (played in the closed beta), Bug Hunter (a report led to a fix). */
export const GIVABLE_GRANTS = ['founder', 'bugHunter'] as const;
/** 'maker': the two who made the game (owner 2026-12-05), every emote; set on the server by hand, never from a panel. */
/** 'cupFinalist' / 'cupChampion': earned in the weekly cup (D219), given by the server when a run ends. */
export const GRANT_IDS = [...GIVABLE_GRANTS, 'maker', 'cupFinalist', 'cupChampion'] as const;
/**
 * A single item the owner gave someone by hand (D265): `gift:<kind>:<id>`, e.g. `gift:emote:farmer`. The server
 * only checks the shape; the game decides what the id unlocks, and an id it doesn't know unlocks nothing.
 */
export type GiftId = `gift:${'card' | 'emblem' | 'title' | 'emote' | 'theme'}:${string}`;
const GIFT = /^gift:(card|emblem|title|emote|theme):[A-Za-z0-9' -]{1,40}$/;
export const isGiftId = (x: unknown): x is GiftId => typeof x === 'string' && GIFT.test(x);
export type GrantId = (typeof GRANT_IDS)[number] | GiftId;
export const isGrantId = (x: unknown): x is GrantId =>
  (GRANT_IDS as readonly unknown[]).includes(x) || isGiftId(x);
/** What the owner's Tester rewards panel may hand out. */
export const isGivableGrant = (x: unknown): x is GrantId =>
  (GIVABLE_GRANTS as readonly unknown[]).includes(x) || isGiftId(x);

export interface Account {
  id: string;
  name: string;
  friendCode: string;
  created: number;
  profile: unknown;
}

export interface Passkey {
  id: string;
  accountId: string;
  publicKey: Uint8Array<ArrayBuffer>;
  counter: number;
  transports: string[];
}

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const token = (bytes = 32) => randomBytes(bytes).toString('base64url');

/** Friend codes and recovery codes avoid look-alike letters (no 0/O, 1/I/L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Five groups of four: about 99 bits, shown once at sign-up. */
export function newRecoveryCode(): string {
  return Array.from({ length: 5 }, () => code(4)).join('-');
}
/** Case, spaces and dashes don't matter when typing it back. */
export const normaliseRecovery = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

export class AccountStore {
  readonly db: Db;

  /** Node's SQLite (sqlite.ts `openDb`, the home server and tests) or a Durable Object's (Cloudflare, D245). */
  constructor(
    db: Db,
    private now: () => number = Date.now,
  ) {
    this.db = db;
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS server_progress (
        account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        progress TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        friend_code TEXT NOT NULL UNIQUE,
        created INTEGER NOT NULL,
        profile TEXT NOT NULL DEFAULT '{}',
        recovery_hash TEXT NOT NULL UNIQUE
      );
      CREATE TABLE IF NOT EXISTS passkeys (
        id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        public_key BLOB NOT NULL,
        counter INTEGER NOT NULL,
        transports TEXT NOT NULL DEFAULT '[]',
        created INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS discord_links (
        discord_id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS grants (
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        grant_id TEXT NOT NULL,
        granted INTEGER NOT NULL,
        reason TEXT NOT NULL DEFAULT '',
        PRIMARY KEY (account_id, grant_id)
      );
      CREATE INDEX IF NOT EXISTS passkeys_account ON passkeys(account_id);
      CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);
    `);
  }

  close() {
    (this.db as { close?: () => void }).close?.();
  }

  // ---------- accounts

  /** A new account with its first passkey. Returns the account and its recovery code (shown once). */
  create(
    id: string,
    name: string,
    key: Omit<Passkey, 'accountId'>,
  ): { account: Account; recoveryCode: string } {
    const recoveryCode = newRecoveryCode();
    let friendCode = code(8);
    while (this.db.prepare('SELECT 1 FROM accounts WHERE friend_code = ?').get(friendCode))
      friendCode = code(8);
    const created = this.now();
    this.db
      .prepare('INSERT INTO accounts (id, name, friend_code, created, recovery_hash) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, friendCode, created, sha(normaliseRecovery(recoveryCode)));
    this.addPasskey({ ...key, accountId: id });
    return { account: { id, name, friendCode, created, profile: {} }, recoveryCode };
  }

  get(id: string): Account | null {
    const r = this.db.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as Row | undefined;
    return r ? toAccount(r) : null;
  }

  byFriendCode(friendCode: string): Account | null {
    const r = this.db
      .prepare('SELECT * FROM accounts WHERE friend_code = ?')
      .get(friendCode.toUpperCase()) as Row | undefined;
    return r ? toAccount(r) : null;
  }

  setName(id: string, name: string) {
    this.db.prepare('UPDATE accounts SET name = ? WHERE id = ?').run(name, id);
  }

  /** XP, stats and achievements the server counted itself from online games (D162); null before the first. */
  serverProgress(id: string): unknown {
    const row = this.db.prepare('SELECT progress FROM server_progress WHERE account_id = ?').get(id) as
      { progress: string } | undefined;
    return row ? (JSON.parse(row.progress) as unknown) : null;
  }

  setServerProgress(id: string, progress: unknown) {
    this.db
      .prepare(
        'INSERT INTO server_progress (account_id, progress) VALUES (?, ?) ON CONFLICT(account_id) DO UPDATE SET progress = excluded.progress',
      )
      .run(id, JSON.stringify(progress));
  }

  // ---------- granted rewards (BETA.md section 5, D185): given by the owner or the server, never by a device

  /** True if newly granted (granting twice keeps the first date and reason). */
  grant(id: string, grantId: GrantId, reason = ''): boolean {
    const r = this.db
      .prepare('INSERT OR IGNORE INTO grants (account_id, grant_id, granted, reason) VALUES (?, ?, ?, ?)')
      .run(id, grantId, this.now(), reason.slice(0, 200));
    return Number(r.changes) > 0;
  }

  revoke(id: string, grantId: GrantId) {
    this.db.prepare('DELETE FROM grants WHERE account_id = ? AND grant_id = ?').run(id, grantId);
  }

  /**
   * Owner tool (D265): everything one account earned moves to another, e.g. a player whose Discord sign-in made a
   * new account. Rewards move (the maker grant too), server-counted progress is added in, and the old account is
   * left empty so a second move can't count anything twice. Its sign-in and friends stay as they were.
   */
  moveEarnings(fromId: string, toId: string, merge: (a: unknown, b: unknown) => unknown): number {
    if (fromId === toId) return 0;
    const moved = this.grantsOf(fromId);
    for (const g of moved) this.grant(toId, g, 'moved from an old account');
    this.db.prepare('DELETE FROM grants WHERE account_id = ?').run(fromId);
    const from = this.serverProgress(fromId);
    if (from) {
      const to = this.serverProgress(toId);
      this.setServerProgress(toId, to ? merge(from, to) : from);
      this.db.prepare('DELETE FROM server_progress WHERE account_id = ?').run(fromId);
    }
    return moved.length;
  }

  grantsOf(id: string): GrantId[] {
    return (
      this.db.prepare('SELECT grant_id FROM grants WHERE account_id = ? ORDER BY granted').all(id) as {
        grant_id: string;
      }[]
    )
      .map((r) => r.grant_id)
      .filter(isGrantId);
  }

  /** Everyone holding a grant, for the owner's panel. */
  allGrants(): { name: string; friendCode: string; grant: GrantId; granted: number; reason: string }[] {
    return (
      this.db
        .prepare(
          'SELECT a.name, a.friend_code, g.grant_id, g.granted, g.reason FROM grants g JOIN accounts a ON a.id = g.account_id ORDER BY g.granted DESC',
        )
        .all() as { name: string; friend_code: string; grant_id: string; granted: number; reason: string }[]
    )
      .filter((r) => isGrantId(r.grant_id))
      .map((r) => ({
        name: r.name,
        friendCode: r.friend_code,
        grant: r.grant_id as GrantId,
        granted: r.granted,
        reason: r.reason,
      }));
  }

  setProfile(id: string, profile: unknown) {
    this.db.prepare('UPDATE accounts SET profile = ? WHERE id = ?').run(JSON.stringify(profile), id);
  }

  /** Everything about the account goes: passkeys, sessions (and later friends and comments) cascade. */
  delete(id: string) {
    this.db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  }

  /** A recovery code signs you in once; a fresh code replaces it, so a leaked old code is useless. */
  recover(recoveryCode: string): { account: Account; recoveryCode: string } | null {
    const r = this.db
      .prepare('SELECT * FROM accounts WHERE recovery_hash = ?')
      .get(sha(normaliseRecovery(recoveryCode))) as Row | undefined;
    if (!r) return null;
    const fresh = newRecoveryCode();
    this.db
      .prepare('UPDATE accounts SET recovery_hash = ? WHERE id = ?')
      .run(sha(normaliseRecovery(fresh)), r.id);
    return { account: toAccount(r), recoveryCode: fresh };
  }

  // ---------- passkeys

  addPasskey(k: Passkey) {
    this.db
      .prepare(
        'INSERT INTO passkeys (id, account_id, public_key, counter, transports, created) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(k.id, k.accountId, k.publicKey, k.counter, JSON.stringify(k.transports), this.now());
  }

  passkey(id: string): Passkey | null {
    const r = this.db.prepare('SELECT * FROM passkeys WHERE id = ?').get(id) as KeyRow | undefined;
    return r ? toPasskey(r) : null;
  }

  passkeysOf(accountId: string): Passkey[] {
    return (
      this.db.prepare('SELECT * FROM passkeys WHERE account_id = ?').all(accountId) as unknown as KeyRow[]
    ).map(toPasskey);
  }

  setCounter(id: string, counter: number) {
    this.db.prepare('UPDATE passkeys SET counter = ? WHERE id = ?').run(counter, id);
  }

  // ---------- Discord (discord.ts)

  /**
   * The account linked to a Discord user, made on their first visit (no passkey: Discord vouches for them). Its
   * recovery code is never shown: they get back in through Discord. The name follows their Discord name.
   */
  discordAccount(discordId: string, name: string): Account {
    const row = this.db
      .prepare('SELECT account_id FROM discord_links WHERE discord_id = ?')
      .get(discordId) as { account_id: string } | undefined;
    if (row) {
      const a = this.get(row.account_id);
      if (a) {
        if (a.name !== name) this.setName(a.id, name);
        return { ...a, name };
      }
    }
    const id = token(16);
    let friendCode = code(8);
    while (this.db.prepare('SELECT 1 FROM accounts WHERE friend_code = ?').get(friendCode))
      friendCode = code(8);
    const created = this.now();
    this.db
      .prepare('INSERT INTO accounts (id, name, friend_code, created, recovery_hash) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, friendCode, created, sha(token()));
    this.db
      .prepare('INSERT OR REPLACE INTO discord_links (discord_id, account_id) VALUES (?, ?)')
      .run(discordId, id);
    return { id, name, friendCode, created, profile: {} };
  }

  /** The account linked to a Discord user, without making one (the bot, D237). */
  linkedAccount(discordId: string): Account | null {
    const row = this.db
      .prepare('SELECT account_id FROM discord_links WHERE discord_id = ?')
      .get(discordId) as { account_id: string } | undefined;
    return row ? this.get(row.account_id) : null;
  }

  /**
   * Joins a Discord user to an existing account (/link, D243). Refused when that Discord user already has a Webtan
   * account of their own, or this account is already joined to another Discord user.
   */
  linkDiscord(discordId: string, accountId: string): 'linked' | 'same' | 'taken' | 'already' {
    const other = this.db
      .prepare('SELECT account_id FROM discord_links WHERE discord_id = ?')
      .get(discordId) as { account_id: string } | undefined;
    if (other) return other.account_id === accountId ? 'same' : 'taken';
    if (this.discordIdOf(accountId)) return 'already';
    this.db
      .prepare('INSERT INTO discord_links (discord_id, account_id) VALUES (?, ?)')
      .run(discordId, accountId);
    return 'linked';
  }

  /** The Discord user linked to an account, if any. */
  discordIdOf(accountId: string): string | null {
    const row = this.db
      .prepare('SELECT discord_id FROM discord_links WHERE account_id = ?')
      .get(accountId) as { discord_id: string } | undefined;
    return row?.discord_id ?? null;
  }

  /** Linked Discord users who hold a reward or are among `friendCodes` (the bot gives the matching roles). */
  discordRoleHolders(friendCodes: Set<string>): { discordId: string; grants: string[]; owner: boolean }[] {
    const rows = this.db
      .prepare(
        `SELECT l.discord_id AS d, a.friend_code AS f, g.grant_id AS g FROM discord_links l
         JOIN accounts a ON a.id = l.account_id LEFT JOIN grants g ON g.account_id = l.account_id`,
      )
      .all() as { d: string; f: string; g: string | null }[];
    const by = new Map<string, { discordId: string; grants: string[]; owner: boolean }>();
    for (const r of rows) {
      const o = by.get(r.d) ?? { discordId: r.d, grants: [], owner: friendCodes.has(r.f) };
      if (r.g) o.grants.push(r.g);
      by.set(r.d, o);
    }
    return [...by.values()].filter((o) => o.owner || o.grants.length);
  }

  // ---------- backups

  /**
   * A consistent copy of every account in `dir` (accounts-YYYY-MM-DD.db, one a day, the last `keep` days kept), safe
   * while players are signed in (SQLite VACUUM INTO). Owner 2026-12-02: back up before scaling.
   */
  backup(dir: string, keep = 14): string {
    mkdirSync(dir, { recursive: true });
    const day = new Date(this.now()).toISOString().slice(0, 10);
    const file = join(dir, `accounts-${day}.db`);
    rmSync(file, { force: true });
    this.db.prepare('VACUUM INTO ?').run(file);
    const old = readdirSync(dir)
      .filter((f) => /^accounts-\d{4}-\d{2}-\d{2}\.db$/.test(f))
      .sort()
      .slice(0, -keep);
    for (const f of old) rmSync(join(dir, f), { force: true });
    return file;
  }

  // ---------- sessions

  /** A new sign-in: returns the token for the cookie; only its fingerprint is stored. */
  startSession(accountId: string): string {
    const t = token();
    this.db
      .prepare('INSERT INTO sessions (token_hash, account_id, expires) VALUES (?, ?, ?)')
      .run(sha(t), accountId, this.now() + SESSION_DAYS * DAY);
    return t;
  }

  /** The account behind a cookie token, if the session is still good. */
  session(t: string | undefined): Account | null {
    if (!t || t.length > 100) return null;
    const r = this.db.prepare('SELECT account_id, expires FROM sessions WHERE token_hash = ?').get(sha(t)) as
      { account_id: string; expires: number } | undefined;
    if (!r) return null;
    if (r.expires < this.now()) {
      this.endSession(t);
      return null;
    }
    return this.get(r.account_id);
  }

  endSession(t: string) {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(t));
  }

  /** "Sign out everywhere", and after a recovery. */
  endAllSessions(accountId: string) {
    this.db.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId);
  }

  sweep() {
    this.db.prepare('DELETE FROM sessions WHERE expires < ?').run(this.now());
  }
}

interface Row {
  id: string;
  name: string;
  friend_code: string;
  created: number;
  profile: string;
}
interface KeyRow {
  id: string;
  account_id: string;
  public_key: Uint8Array;
  counter: number;
  transports: string;
}

function toAccount(r: Row): Account {
  let profile: unknown = {};
  try {
    profile = JSON.parse(r.profile);
  } catch {
    // keep {}
  }
  return { id: r.id, name: r.name, friendCode: r.friend_code, created: r.created, profile };
}

function toPasskey(r: KeyRow): Passkey {
  return {
    id: r.id,
    accountId: r.account_id,
    publicKey: new Uint8Array(r.public_key),
    counter: r.counter,
    transports: JSON.parse(r.transports) as string[],
  };
}

export const newAccountId = () => token(16);
