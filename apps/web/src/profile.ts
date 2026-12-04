/**
 * The player's profile on this device: name and favourite colour (owner 2026-12-01). Accounts, stats,
 * achievements and match history come with online tables (ROADMAP). The name shares its key with network play.
 */
import type { Showcase } from './progress/cosmetics';
import { notifyChanged } from './progress/changes';
export interface Profile {
  name: string;
  /** index into the player colours */
  color: number;
}

const NAME_KEY = 'webtan.name';
const COLOR_KEY = 'webtan.color';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function loadProfile(): Profile {
  const c = Number(read(COLOR_KEY));
  return { name: read(NAME_KEY) ?? '', color: Number.isInteger(c) && c >= 0 ? c : 0 };
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(NAME_KEY, p.name.trim().slice(0, 20));
    localStorage.setItem(COLOR_KEY, String(p.color));
  } catch {
    // private mode: kept for this visit only
  }
  notifyChanged();
}

/** Showcase choices and claimed Voyage levels (progress/cosmetics.ts), kept apart from the name and colour. */
const SHOWCASE_KEY = 'webtan.showcase.v1';

export interface ShowcaseSave {
  showcase?: Partial<Showcase>;
  claimed: number[];
  /**
   * Server rewards (Founding Tester, Bug Hunter...) already looked at. Kept with the account, not only this browser,
   * so the "New rewards unlocked" note does not come back in Discord or on another device (owner 2026-12-05, D250).
   */
  seen?: string[];
}

export function loadShowcase(): ShowcaseSave {
  try {
    const raw = JSON.parse(read(SHOWCASE_KEY) ?? 'null') as Partial<ShowcaseSave> | null;
    const claimed = Array.isArray(raw?.claimed) ? raw!.claimed.filter((n) => Number.isInteger(n)) : [];
    const seen = Array.isArray(raw?.seen) ? raw!.seen.filter((g): g is string => typeof g === 'string') : [];
    return { showcase: raw?.showcase ?? undefined, claimed, ...(seen.length ? { seen } : {}) };
  } catch {
    return { claimed: [] };
  }
}

export function saveShowcase(s: ShowcaseSave) {
  try {
    localStorage.setItem(SHOWCASE_KEY, JSON.stringify(s));
  } catch {
    // private mode: kept for this visit only
  }
  notifyChanged();
}
