/**
 * Players' maps (custom matches item 10, D222): who may publish a workshop island for everyone. Making maps is
 * always open to all; publishing grows with your level so the shelf can't be flooded (owner 2026-12-05: "limit
 * them based on level.. but always allowing someone to create custom maps, this way people cant spam them").
 * Shared by the server (which decides) and the workshop (which explains).
 */
export const PUBLISH_MIN_LEVEL = 3;
/** Published maps you may have up at once, by level. */
export function publishSlots(level: number): number {
  if (level < PUBLISH_MIN_LEVEL) return 0;
  if (level < 8) return 1;
  if (level < 15) return 3;
  return 5;
}
/** At most one new map a day. */
export const PUBLISH_GAP_MS = 24 * 60 * 60 * 1000;
/** Reports from this many different players hide a map until the owner looks (they never have to). */
export const REPORTS_TO_HIDE = 3;

export interface PublishedMap {
  id: number;
  name: string;
  author: string;
  authorCode: string;
  tiles: number;
  likes: number;
  liked: boolean;
  mine: boolean;
  created: number;
  draft: { name: string; tiles: { q: number; r: number; terrain: string; number?: number | 'random' }[] };
}

export interface PublishStatus {
  signedIn: boolean;
  level: number;
  slots: number;
  used: number;
  /** When you may publish next (ms), or 0. */
  nextAt: number;
}

/** Why you can't publish now, in plain words; null when you can. */
export function publishBlock(s: PublishStatus, now: number): string | null {
  if (!s.signedIn) return 'Sign in to publish your islands.';
  if (s.level < PUBLISH_MIN_LEVEL)
    return `Publishing opens at level ${PUBLISH_MIN_LEVEL} (you are level ${s.level}). You can still make, save and share maps by code.`;
  if (s.used >= s.slots)
    return `You have ${s.used} published map${s.used === 1 ? '' : 's'}, the most for your level. Take one down to publish another.`;
  if (s.nextAt > now) {
    const h = Math.ceil((s.nextAt - now) / 3_600_000);
    return `One new map a day: you can publish again in ${h} hour${h === 1 ? '' : 's'}.`;
  }
  return null;
}

/**
 * Ranked and the weekly cup open after this many finished online games (audience queue item 3, D226), so a
 * ranked table never has someone who has never played. Counted by the server from the games it ran.
 */
export const RANKED_MIN_GAMES = 3;

/** Why ranked is closed to you, or null when it's open. */
export function rankedLock(played: number, min = RANKED_MIN_GAMES): string | null {
  if (played >= min) return null;
  const left = min - played;
  return `Ranked and the cup open after ${min} finished online games. ${left} more to go: play a casual table (bots count).`;
}

/** The reliability mark (D227): shown once a player has started this many online games. */
export const RELIABILITY_MIN_GAMES = 5;

export interface Reliability {
  started: number;
  finished: number;
  /** Whole percent finished, or null until RELIABILITY_MIN_GAMES games. */
  percent: number | null;
  /** 'steady' 90%+, 'fair' 70-89%, 'shaky' below. */
  band: 'steady' | 'fair' | 'shaky' | null;
}

export function reliabilityOf(started: number, finished: number): Reliability {
  const f = Math.min(finished, started);
  if (started < RELIABILITY_MIN_GAMES) return { started, finished: f, percent: null, band: null };
  const percent = Math.round((100 * f) / started);
  return { started, finished: f, percent, band: percent >= 90 ? 'steady' : percent >= 70 ? 'fair' : 'shaky' };
}
