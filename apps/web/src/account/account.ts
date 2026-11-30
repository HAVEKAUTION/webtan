/**
 * The signed-in account, if any (server: apps/server/src/accounts). Sign-in is by passkey: the phone's or computer's
 * own unlock (face, fingerprint, PIN). The server keeps a copy of your profile; this file keeps the two in step.
 */
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { loadProfile, loadShowcase, saveProfile, saveShowcase } from '../profile';
import { onChanged } from '../progress/changes';
import { loadProgress, replaceProgress } from '../progress/store';
import { isCloudProfile, mergeProfiles, type CloudProfile } from './merge';

export interface OwnAccount {
  name: string;
  friendCode: string;
  created: number;
  profile: unknown;
}

export type AccountState =
  { status: 'loading' | 'offline' } | { status: 'out' } | { status: 'in'; account: OwnAccount };

/** Passkeys need a secure page (https, or localhost) and a browser that has them. */
export function passkeysAvailable(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && 'PublicKeyCredential' in window;
}

class ApiError extends Error {}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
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
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'AbortError') return 'Cancelled.';
  if (name === 'InvalidStateError') return 'This device already has a passkey for that account.';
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
    this.applying = false;
    this.set({ status: 'in', account: { ...account, profile: merged } });
    void this.push();
  }

  private localCopy(): CloudProfile {
    return {
      v: 1,
      updated: Date.now(),
      color: loadProfile().color,
      showcase: loadShowcase(),
      progress: loadProgress(),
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
