/**
 * Things you make that follow your account (owner 2026-12-05, D261): My islands from the map workshop and your
 * saved rule sets. Each kind is a list of items with an id and a "last changed" time; a deletion is kept for a while
 * as a tombstone so a device that was offline can't bring the item back. The page and the server join lists the
 * same way (`mergeKept`), newest change wins per item.
 */
export const KEEP_KINDS = {
  islands: { max: 50, bytes: 400_000 },
  rulesets: { max: 20, bytes: 40_000 },
} as const;
export type KeepKind = keyof typeof KEEP_KINDS;
export const isKeepKind = (k: string): k is KeepKind => Object.hasOwn(KEEP_KINDS, k);

export interface KeptItem {
  id: string;
  /** ms since 1970 */
  updated: number;
  deleted?: true;
  /** the item itself (a map draft, a rule set); absent on a deletion */
  data?: unknown;
}

/** How long a deletion is remembered. */
export const TOMBSTONE_MS = 90 * 86_400_000;
const MAX_TOMBSTONES = 100;

/** A list the other side sent, checked for shape and size; null if it isn't one. */
export function cleanKept(raw: unknown, kind: KeepKind): KeptItem[] | null {
  if (!Array.isArray(raw) || raw.length > KEEP_KINDS[kind].max + MAX_TOMBSTONES) return null;
  const out: KeptItem[] = [];
  for (const r of raw as Partial<KeptItem>[]) {
    if (!r || typeof r !== 'object') return null;
    if (typeof r.id !== 'string' || !/^[\w-]{1,40}$/.test(r.id)) return null;
    if (!Number.isSafeInteger(r.updated) || r.updated! < 0) return null;
    if (r.deleted === true) out.push({ id: r.id, updated: r.updated!, deleted: true });
    else if (r.data && typeof r.data === 'object' && !Array.isArray(r.data))
      out.push({ id: r.id, updated: r.updated!, data: r.data });
    else return null;
  }
  return JSON.stringify(out).length <= KEEP_KINDS[kind].bytes ? out : null;
}

/** Both lists joined: per id the newer change wins (a deletion wins a tie); newest first; old deletions dropped. */
export function mergeKept(
  a: readonly KeptItem[],
  b: readonly KeptItem[],
  kind: KeepKind,
  now: number,
): KeptItem[] {
  const by = new Map<string, KeptItem>();
  for (const it of [...a, ...b]) {
    const have = by.get(it.id);
    if (!have || it.updated > have.updated || (it.updated === have.updated && it.deleted && !have.deleted))
      by.set(it.id, it);
  }
  const all = [...by.values()].sort((x, y) => y.updated - x.updated);
  const live = all.filter((x) => !x.deleted).slice(0, KEEP_KINDS[kind].max);
  const gone = all.filter((x) => x.deleted && now - x.updated < TOMBSTONE_MS).slice(0, MAX_TOMBSTONES);
  return [...live, ...gone];
}
