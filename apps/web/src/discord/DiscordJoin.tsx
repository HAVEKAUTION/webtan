/**
 * Inside Discord (bug d7dc3d917d, D247): the main menu shows at once and Discord sign-in runs behind it, so Solo
 * can be played straight away and nobody waits on a "Joining your Discord activity" screen. Online play waits for
 * the sign-in; this strip says how it is going and offers Try again when it fails.
 */
import { useSyncExternalStore } from 'react';
import { askForAcceleration, isDiscord, startDiscord, type DiscordStart } from './discord';
import { account } from '../account/account';
import { loadProfile, saveProfile } from '../profile';
import { webglAvailable } from '../render/webgl';

export type DiscordStatus =
  | { kind: 'off' }
  | { kind: 'connecting' }
  | { kind: 'in'; start: DiscordStart }
  | { kind: 'failed'; message: string };

let status: DiscordStatus = { kind: isDiscord() ? 'connecting' : 'off' };
const listeners = new Set<() => void>();
const set = (s: DiscordStatus) => {
  status = s;
  for (const l of listeners) l();
};
export const discordStatus = {
  get: () => status,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
export const useDiscordStatus = () => useSyncExternalStore(discordStatus.subscribe, discordStatus.get);

let running = false;
/** Starts (or retries) the Discord sign-in. Never reloads: Discord only connects to a page once, at launch. */
export function beginDiscord() {
  if (!isDiscord() || running || status.kind === 'in') return;
  running = true;
  document.documentElement.classList.add('discord');
  set({ kind: 'connecting' });
  startDiscord().then(
    (d) => {
      running = false;
      // no 3D: ask Discord to switch hardware acceleration on (the flat board is used meanwhile)
      if (!webglAvailable()) askForAcceleration();
      // the account was checked when the page loaded, before this sign-in existed (owner 2026-12-02)
      void account.refresh();
      // no name yet: use the Discord one, so you're never "Set your name" inside Discord
      const p = loadProfile();
      if (!p.name.trim()) saveProfile({ ...p, name: d.name.slice(0, 20) });
      set({ kind: 'in', start: d });
    },
    (e: unknown) => {
      running = false;
      set({ kind: 'failed', message: e instanceof Error ? e.message : 'Could not connect to Discord.' });
    },
  );
}

/** A small strip on the menu while signing in, or when it failed. Nothing once signed in, or on the web. */
export function DiscordStatusStrip() {
  const s = useDiscordStatus();
  if (s.kind === 'connecting')
    return (
      <p className="discord-strip" role="status">
        Signing in with Discord. Solo is ready now; online play opens in a moment.
      </p>
    );
  if (s.kind === 'failed')
    return (
      <div className="discord-strip failed" role="alert">
        <span>{s.message} Solo still works.</span>
        <button onClick={beginDiscord}>Try again</button>
      </div>
    );
  return null;
}
