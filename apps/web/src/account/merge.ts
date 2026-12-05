/**
 * Your profile on two devices: what the account keeps, and how two copies become one when you sign in.
 * Rules: the copy with more XP wins for progress and stats; achievements and claimed Voyage rewards are joined
 * (you never lose one); the newest showcase and colour win. Pure, so it is tested (merge.test.ts).
 */
import { mergeFlags, type Flags } from './flags';
import type { Progress } from '../progress/progress';
import type { ShowcaseSave } from '../profile';

export interface CloudProfile {
  v: 1;
  /** when this copy was last changed (ms) */
  updated: number;
  color: number;
  showcase: ShowcaseSave;
  progress: Progress;
  /** small "already seen" states (D257) */
  flags?: Flags;
}

const COUNTED_KEEP = 300;

export function isCloudProfile(x: unknown): x is CloudProfile {
  const p = x as CloudProfile | null;
  return (
    !!p && p.v === 1 && typeof p.updated === 'number' && !!p.progress && typeof p.progress.xp === 'number'
  );
}

export function mergeProfiles(local: CloudProfile, remote: CloudProfile | null): CloudProfile {
  if (!remote) return local;
  const base = remote.progress.xp > local.progress.xp ? remote.progress : local.progress;
  const achievements: Record<string, string> = { ...remote.progress.achievements };
  for (const [id, when] of Object.entries(local.progress.achievements))
    if (!achievements[id] || when < achievements[id]!) achievements[id] = when;
  const counted = [...new Set([...remote.progress.counted, ...local.progress.counted])].slice(-COUNTED_KEEP);
  const newer = remote.updated > local.updated ? remote : local;
  return {
    v: 1,
    updated: Math.max(local.updated, remote.updated),
    color: newer.color,
    showcase: {
      showcase: newer.showcase.showcase ?? local.showcase.showcase ?? remote.showcase.showcase,
      claimed: [...new Set([...local.showcase.claimed, ...remote.showcase.claimed])].sort((a, b) => a - b),
      seen: [...new Set([...(local.showcase.seen ?? []), ...(remote.showcase.seen ?? [])])].sort(),
    },
    progress: { ...base, achievements, counted },
    flags: mergeFlags(local.flags ?? {}, remote.flags, remote.updated > local.updated),
  };
}
