/**
 * The signed-in account, if any (server: apps/server/src/accounts). Sign-in is by passkey: the phone's or computer's
 * own unlock (face, fingerprint, PIN). The server keeps a copy of your profile; this file keeps the two in step.
 */
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { loadProfile, loadShowcase, saveProfile, saveShowcase } from '../profile';
import { onChanged } from '../progress/changes';
import { loadProgress, loadRecent, mergeRecent, replaceProgress } from '../progress/store';
import type { RecentGame } from '../progress/progress';
import { isCloudProfile, mergeProfiles, type CloudProfile } from './merge';
import { applyFlags, loadFlags } from './flags';
import type { KeepKind, KeptItem } from '@webtan/protocol';
import { applyKeptIslands, keptIslands } from '../workshop/store';
import { applyKeptRuleSets, keptRuleSets } from '../ui/RuleSets';

/** What follows the account besides the profile (D261): this device's list, and how to take the joined one. */
const KEPT: Record<KeepKind, { local: () => KeptItem[]; apply: (items: readonly KeptItem[]) => void }> = {
  islands: { local: keptIslands, apply: applyKeptIslands },
  rulesets: { local: keptRuleSets, apply: applyKeptRuleSets },
};
import { apiBase, discordAuthHeader, isDiscord } from '../discord/discord';

export interface OwnAccount {
  name: string;
  friendCode: string;
  created: number;
  profile: unknown;
  /** Can see and act on player reports (D163). */
  owner?: boolean;
  /** Rewards the server gave (D185, D219): 'founder', 'bugHunter', 'cupFinalist', 'cupChampion'. */
  grants?: string[];
  /** Joined to a Discord account (D243), and whether the server can do /link. */
  discordLinked?: boolean;
  discordLinkable?: boolean;
}

export type AccountState =
  { status: 'loading' | 'offline' } | { status: 'out' } | { status: 'in'; account: OwnAccount };

const SHARE_TIP = 'On the computer running Webtan, run pnpm share and open the https:// address it prints.';

/**
 * Why passkeys can't work on this page, in plain words, or null if they can (owner 2026-12-01: passkeys failed when
 * the game was opened from another device over plain http). Browsers only allow passkeys on https pages (localhost
 * is the one exception) and never on a bare number address like 192.168.1.20.
 */
export function passkeyBlocker(page: { secure: boolean; host: string; hasPasskeys: boolean }): string | null {
  const ip = /^\d+\.\d+\.\d+\.\d+$/.test(page.host) || page.host.includes(':');
  if (!page.secure)
    return `Passkeys only work on a secure page (one starting with https://). This page is plain http, which is normal when you open the game from another device on your network. ${SHARE_TIP}`;
  if (ip && page.host !== '127.0.0.1' && page.host !== '::1')
    return `Passkeys don't work on a number address like ${page.host}. ${SHARE_TIP}`;
  if (!page.hasPasskeys)
    return "This browser can't use passkeys. Try an up-to-date Chrome, Edge, Safari or Firefox.";
  return null;
}

/** passkeyBlocker for the page you are on. */
export function passkeyProblem(): string | null {
  if (typeof window === 'undefined') return null;
  return passkeyBlocker({
    secure: window.isSecureContext,
    host: window.location.hostname.replace(/^\[|\]$/g, ''),
    hasPasskeys: 'PublicKeyCredential' in window,
  });
}

export class ApiError extends Error {}

export async function call<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(apiBase() + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...discordAuthHeader(),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  let data: unknown = null;
  try {
    data = await r.json();
  } catch {
    // not JSON: no server here (plain dev server, or offline)
  }
  if (!r.ok || data === null) {
    const msg = (data as { error?: string } | null)?.error;
    throw new ApiError(msg ?? 'The game server could not be reached.');
  }
  return data as T;
}

/** Cancelling the phone's passkey prompt is not an error worth shouting about. */
function friendly(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return passkeyErrorText(e);
}

/** A browser's passkey error, in plain words. */
export function passkeyErrorText(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'AbortError') return 'Cancelled.';
  if (name === 'NotAllowedError') {
    if (isDiscord())
      return "Passkeys can't open inside Discord. Here you're signed in with your Discord account instead.";
    // Usually "no passkey for this site": passkeys belong to one web address (owner 2026-12-02 hit this)
    return `Nothing was signed in. If it said no passkey was found: a passkey only works on the web address it was made on (${globalThis.location?.host ?? 'this site'}), so one made on another address (for example localhost) won't show here. Use your recovery code below, or make a new account on this address.`;
  }
  if (name === 'InvalidStateError') return 'This device already has a passkey for that account.';
  if (name === 'SecurityError') return passkeyProblem() ?? `This address can't use passkeys. ${SHARE_TIP}`;
  if (name === 'NotSupportedError') return "This browser or device can't make passkeys.";
  return e instanceof Error ? e.message : 'Something went wrong.';
}

class AccountClient {
  state: AccountState = { status: 'loading' };
  /**
   * A recovery code waiting to be shown (after sign-up or recovery). Kept here, not in the screen, because signing
   * in reloads the profile screen; cleared once the player says they saved it.
   */
  pendingRecovery: string | null = null;

  clearRecovery() {
    this.pendingRecovery = null;
    for (const fn of this.listeners) fn();
  }
  private listeners = new Set<() => void>();
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private applying = false;

  constructor() {
    if (typeof window === 'undefined') return;
    onChanged(() => this.syncSoon());
    void this.refresh();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  private set(s: AccountState) {
    // another account may sign in next: its matches are its own (D253)
    if (s.status !== 'in' && this.state.status === 'in') {
      this.sentMatches.clear();
      this.matchesLoaded = false;
      this.keptSent = {};
    }
    this.state = s;
    for (const fn of this.listeners) fn();
  }

  async refresh() {
    try {
      const { account } = await call<{ account: OwnAccount | null }>('/api/me');
      if (account) this.signedIn(account);
      else this.set({ status: 'out' });
    } catch {
      this.set({ status: 'offline' });
    }
  }

  /** Bring this device and the account together, then upload the joined copy. */
  private signedIn(account: OwnAccount) {
    const merged = mergeProfiles(this.localCopy(), isCloudProfile(account.profile) ? account.profile : null);
    this.applying = true;
    replaceProgress(merged.progress);
    saveShowcase(merged.showcase);
    saveProfile({ name: account.name, color: merged.color });
    applyFlags(merged.flags ?? {});
    this.applying = false;
    this.set({ status: 'in', account: { ...account, profile: merged } });
    void this.push();
    if (!this.matchesLoaded) void this.pullMatches();
  }

  private localCopy(): CloudProfile {
    return {
      v: 1,
      updated: Date.now(),
      color: loadProfile().color,
      showcase: loadShowcase(),
      progress: loadProgress(),
      flags: loadFlags(),
    };
  }

  private syncSoon() {
    if (this.applying || this.state.status !== 'in') return;
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => void this.push(), 1500);
  }

  private async push() {
    if (this.state.status !== 'in') return;
    try {
      await call('/api/profile', { profile: this.localCopy() });
    } catch {
      // tried again on the next change
    }
    await this.pushMatches();
    await this.syncKept();
  }

  /** The last list each kind sent or took, so an unchanged kind isn't sent again (D261). */
  private keptSent: Partial<Record<KeepKind, string>> = {};

  /** My islands and saved rule sets follow the account (D261): send this device's list, take the joined one. */
  private async syncKept() {
    for (const kind of Object.keys(KEPT) as KeepKind[]) {
      if (this.state.status !== 'in') return;
      const local = KEPT[kind].local();
      const sig = JSON.stringify(local);
      if (this.keptSent[kind] === sig) continue;
      try {
        const { items } = await call<{ items: KeptItem[] }>(`/api/keep/${kind}`, { items: local });
        this.applying = true;
        KEPT[kind].apply(items);
        this.applying = false;
        this.keptSent[kind] = JSON.stringify(KEPT[kind].local());
      } catch {
        // an older server, or offline: tried again on the next change
      }
    }
  }

  /** Games the account already has (D253): what the server sent, or what we sent it. */
  private sentMatches = new Set<string>();
  private matchesLoaded = false;

  /** Your recent matches follow the account (D253): bring the account's in, send this device's new ones. */
  private async pullMatches() {
    try {
      const { games } = await call<{ games: RecentGame[] }>('/api/matches');
      for (const g of games) this.sentMatches.add(g.key);
      this.matchesLoaded = true;
      this.applying = true;
      mergeRecent(games);
      this.applying = false;
      await this.pushMatches();
    } catch {
      // an older server, or offline: the games stay on this device
    }
  }

  private async pushMatches() {
    if (!this.matchesLoaded || this.state.status !== 'in') return;
    for (const g of loadRecent().slice().reverse()) {
      if (this.sentMatches.has(g.key)) continue;
      try {
        await call('/api/matches', { game: g });
        this.sentMatches.add(g.key);
      } catch {
        return; // tried again on the next change
      }
    }
  }

  /** Returns the recovery code to show once, or throws a message for the player. */
  async signUp(name: string, adult: boolean): Promise<string> {
    try {
      const o = await call<{
        flowId: string;
        options: Parameters<typeof startRegistration>[0]['optionsJSON'];
      }>('/api/auth/register/options', { name, adult });
      const response = await startRegistration({ optionsJSON: o.options });
      const r = await call<{ account: OwnAccount; recoveryCode: string }>('/api/auth/register/verify', {
        flowId: o.flowId,
        response,
      });
      this.pendingRecovery = r.recoveryCode;
      this.signedIn(r.account);
      return r.recoveryCode;
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }

  async signIn() {
    try {
      const o = await call<{
        flowId: string;
        options: Parameters<typeof startAuthentication>[0]['optionsJSON'];
      }>('/api/auth/login/options', {});
      const response = await startAuthentication({ optionsJSON: o.options });
      const r = await call<{ account: OwnAccount }>('/api/auth/login/verify', { flowId: o.flowId, response });
      this.signedIn(r.account);
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }

  /** Signs in with a recovery code; returns the new code (the old one stops working). */
  async recover(code: string): Promise<string> {
    try {
      const r = await call<{ account: OwnAccount; recoveryCode: string }>('/api/auth/recover', { code });
      this.pendingRecovery = r.recoveryCode;
      this.signedIn(r.account);
      return r.recoveryCode;
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }

  async addPasskey() {
    try {
      const o = await call<{
        flowId: string;
        options: Parameters<typeof startRegistration>[0]['optionsJSON'];
      }>('/api/auth/passkey/options', {});
      const response = await startRegistration({ optionsJSON: o.options });
      await call('/api/auth/passkey/verify', { flowId: o.flowId, response });
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }

  /** A short code to type as /link in the Webtan Discord server (D243). */
  async discordCode(): Promise<string> {
    try {
      return (await call<{ code: string }>('/api/account/discord-code', {})).code;
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }

  async rename(name: string) {
    try {
      const r = await call<{ account: OwnAccount }>('/api/account/name', { name });
      if (this.state.status === 'in')
        this.set({ status: 'in', account: { ...this.state.account, name: r.account.name } });
      this.applying = true;
      saveProfile({ ...loadProfile(), name: r.account.name });
      this.applying = false;
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }

  async signOut(everywhere = false) {
    try {
      await call('/api/auth/logout', { everywhere });
    } finally {
      this.set({ status: 'out' });
    }
  }

  /** Your progress stays on this device; the account and its copy are gone. */
  async deleteAccount() {
    try {
      await call('/api/account/delete', { confirm: 'DELETE' });
      this.set({ status: 'out' });
    } catch (e) {
      throw new Error(friendly(e), { cause: e });
    }
  }
}

export const account = new AccountClient();

/** The rewards the server gave the signed-in player (D185); none when signed out. */
export function myGrants(): string[] {
  return account.state.status === 'in' ? (account.state.account.grants ?? []) : [];
}
