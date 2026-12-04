/**
 * The featured ranked map (custom matches item 7, D218): ranked plays one map for a fortnight, then the next in
 * the rotation (owner 2026-12-05: "featured maps run weekly or fortnightly"; two weeks gives time to learn a map).
 * Only maps that play fair for 3-4 players are in it, and the plain balanced island comes round once a cycle.
 * Worked out from the date alone, so every server and client agrees without anyone running it.
 */
import type { MapKind } from '@webtan/engine';

/** Monday 30 November 2026, 00:00 UTC: period 0 starts here. */
export const FEATURED_EPOCH = Date.UTC(2026, 10, 30);
export const FEATURED_PERIOD_MS = 14 * 24 * 60 * 60 * 1000;

export const FEATURED_ROTATION: readonly MapKind[] = [
  'shelf:lagoon',
  'spread',
  'shelf:twin-isles',
  'randomConstrained',
  'shelf:crescent',
  'shelf:long-coast',
  'shelf:diamond',
];

export interface Featured {
  mapKind: MapKind;
  /** When this map's fortnight ends (ms since 1970). */
  endsAt: number;
  /** The map after it. */
  next: MapKind;
}

export function featuredRanked(now: number): Featured {
  const period = Math.floor((now - FEATURED_EPOCH) / FEATURED_PERIOD_MS);
  const at = (p: number) =>
    FEATURED_ROTATION[
      ((p % FEATURED_ROTATION.length) + FEATURED_ROTATION.length) % FEATURED_ROTATION.length
    ]!;
  return {
    mapKind: at(period),
    endsAt: FEATURED_EPOCH + (period + 1) * FEATURED_PERIOD_MS,
    next: at(period + 1),
  };
}
