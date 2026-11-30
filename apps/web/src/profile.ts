/**
 * The player's profile on this device: name and favourite colour (owner 2026-12-01). Accounts, stats,
 * achievements and match history come with online tables (ROADMAP). The name shares its key with network play.
 */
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
}
