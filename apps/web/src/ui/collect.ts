/**
 * "Things to collect" (owner 2026-12-04: notifications like gacha games, so you know there's something waiting in
 * your profile). Pure counting plus a tiny store of which server-granted rewards you've already seen.
 */
import { claimable } from '../progress/cosmetics';
import type { Progress } from '../progress/progress';
import { loadShowcase, saveShowcase } from '../profile';

const SEEN_KEY = 'webtan.seenGrants';

export interface Collectables {
  /** Voyage levels reached but not claimed. */
  voyage: number;
  /** Rewards the server gave you that you haven't looked at yet (Founding Tester, Bug Hunter). */
  grants: number;
  /** Friend requests waiting for an answer. */
  requests: number;
  total: number;
}

export function countCollectables(
  p: Progress,
  claimed: number[],
  grants: readonly string[],
  seen: readonly string[],
  requests: number,
): Collectables {
  const voyage = claimable(p, claimed).length;
  const fresh = grants.filter((g) => !seen.includes(g)).length;
  return { voyage, grants: fresh, requests, total: voyage + fresh + requests };
}

/** What the note under the profile button says, and which profile tab it opens; null when nothing waits. */
export function collectNote(
  c: Collectables,
): { text: string; tab: 'voyage' | 'showcase' | 'friends' } | null {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (c.voyage) return { text: `${n(c.voyage, 'reward', 'rewards')} to claim`, tab: 'voyage' };
  if (c.grants) return { text: `New ${c.grants === 1 ? 'reward' : 'rewards'} unlocked`, tab: 'showcase' };
  if (c.requests) return { text: n(c.requests, 'friend request', 'friend requests'), tab: 'friends' };
  return null;
}

/** Seen on this browser before D250 (kept for players who saw them then) plus seen on the account. */
export function seenGrants(): string[] {
  let old: string[] = [];
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as unknown;
    old = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    /* storage blocked */
  }
  return [...new Set([...old, ...(loadShowcase().seen ?? [])])];
}

/** Remembered with the showcase, which travels with the account (D250). */
export function markGrantsSeen(grants: readonly string[]) {
  const s = loadShowcase();
  const seen = [...new Set([...seenGrants(), ...grants])].sort();
  if (seen.length === (s.seen ?? []).length) return;
  saveShowcase({ ...s, seen });
}
