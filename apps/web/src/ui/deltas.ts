/**
 * What each event did to players' hands, for the +1/−1 chips under each player's banner (owner request).
 * Works on redacted events too: a hidden stolen card shows as an unknown card.
 */
import { RESOURCES, type GameEvent, type Resource, type ResourceCounts } from '@webtan/engine';

export type DeltaKey = Resource | 'card';
export interface Delta {
  player: number;
  key: DeltaKey;
  n: number;
}

const COST: Record<'road' | 'settlement' | 'city' | 'dev', Partial<ResourceCounts>> = {
  road: { lumber: 1, brick: 1 },
  settlement: { lumber: 1, brick: 1, wool: 1, grain: 1 },
  city: { grain: 2, ore: 3 },
  dev: { wool: 1, grain: 1, ore: 1 },
};

function counts(player: number, c: Partial<ResourceCounts>, sign: 1 | -1): Delta[] {
  return RESOURCES.filter((r) => (c[r] ?? 0) > 0).map((r) => ({ player, key: r, n: sign * (c[r] ?? 0) }));
}

export function eventDeltas(e: GameEvent): Delta[] {
  switch (e.type) {
    case 'ResourcesProduced':
    case 'SetupResources':
    case 'YearOfPlentyTaken':
      return counts(e.player, e.resources, 1);
    case 'Discarded':
      return counts(e.player, e.resources, -1);
    case 'CardStolen': {
      const key: DeltaKey = e.resource ?? 'card';
      return [
        { player: e.thief, key, n: 1 },
        { player: e.victim, key, n: -1 },
      ];
    }
    case 'RoadBuilt':
      return e.free ? [] : counts(e.player, COST.road, -1);
    case 'SettlementBuilt':
      return e.free ? [] : counts(e.player, COST.settlement, -1);
    case 'CityBuilt':
      return counts(e.player, COST.city, -1);
    case 'DevCardBought':
      return counts(e.player, COST.dev, -1);
    case 'MonopolyTaken':
      return e.total > 0 ? [{ player: e.player, key: e.resource, n: e.total }] : [];
    case 'BankTraded':
      return [
        { player: e.player, key: e.give, n: -e.giveCount },
        { player: e.player, key: e.get, n: 1 },
      ];
    case 'TradeCompleted':
      return [
        ...counts(e.from, e.give, -1),
        ...counts(e.from, e.get, 1),
        ...counts(e.with, e.get, -1),
        ...counts(e.with, e.give, 1),
      ];
    default:
      return [];
  }
}

/** Sums deltas per player and key, dropping zeros. */
export function sumDeltas(ds: Delta[]): Map<number, { key: DeltaKey; n: number }[]> {
  const by = new Map<number, Map<DeltaKey, number>>();
  for (const d of ds) {
    const m = by.get(d.player) ?? new Map<DeltaKey, number>();
    m.set(d.key, (m.get(d.key) ?? 0) + d.n);
    by.set(d.player, m);
  }
  const out = new Map<number, { key: DeltaKey; n: number }[]>();
  for (const [p, m] of by) {
    const list = [...m.entries()].filter(([, n]) => n !== 0).map(([key, n]) => ({ key, n }));
    if (list.length) out.set(p, list);
  }
  return out;
}

/**
 * The chips to show under each banner right now. Each player's changes are grouped into one burst (events within
 * `burstMs` of their newest one) that stays fixed until it expires, so the numbers never shift while on screen
 * and the pop-in plays once per burst (bug: chips re-animated every tick and totals drifted). `id` is the newest
 * event's id, used as the React key.
 */
export function deltaBursts(
  feed: { id: number; at: number; event: GameEvent }[],
  now: number,
  showMs: number,
  burstMs = 1500,
): Map<number, { id: number; items: { key: DeltaKey; n: number }[] }> {
  const newest = new Map<number, { id: number; at: number }>();
  for (const f of feed) {
    if (f.at <= now - showMs) continue;
    for (const d of eventDeltas(f.event)) {
      const cur = newest.get(d.player);
      if (!cur || f.at > cur.at || (f.at === cur.at && f.id > cur.id))
        newest.set(d.player, { id: f.id, at: f.at });
    }
  }
  const out = new Map<number, { id: number; items: { key: DeltaKey; n: number }[] }>();
  for (const [p, n] of newest) {
    const ds = feed
      .filter((f) => f.at >= n.at - burstMs && f.at <= n.at)
      .flatMap((f) => eventDeltas(f.event))
      .filter((d) => d.player === p);
    const items = sumDeltas(ds).get(p);
    if (items?.length) out.set(p, { id: n.id, items });
  }
  return out;
}
