/** Basic shared types and resource helpers. RULES §1. */

export type Resource = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore';
export const RESOURCES: readonly Resource[] = ['lumber', 'brick', 'wool', 'grain', 'ore'];

export type ResourceCounts = Record<Resource, number>;

export type Terrain = 'forest' | 'hills' | 'pasture' | 'fields' | 'mountains' | 'desert';
export const TERRAINS: readonly Terrain[] = ['forest', 'hills', 'pasture', 'fields', 'mountains', 'desert'];

/** RULES §1.1 */
export const TERRAIN_RESOURCE: Record<Terrain, Resource | null> = {
  forest: 'lumber',
  hills: 'brick',
  pasture: 'wool',
  fields: 'grain',
  mountains: 'ore',
  desert: null,
};

export type DevCard = 'knight' | 'roadBuilding' | 'yearOfPlenty' | 'monopoly' | 'victoryPoint';
export const DEV_CARDS: readonly DevCard[] = [
  'knight',
  'roadBuilding',
  'yearOfPlenty',
  'monopoly',
  'victoryPoint',
];

/** RULES §1.5 */
export const DEV_DECK_COUNTS: Record<DevCard, number> = {
  knight: 14,
  victoryPoint: 5,
  roadBuilding: 2,
  yearOfPlenty: 2,
  monopoly: 2,
};
export const DEV_DECK_SIZE = 25;

/** RULES §1.8: the bigger deck for 5–6 players (34 cards). */
export const LARGE_DEV_DECK_COUNTS: Record<DevCard, number> = {
  knight: 20,
  victoryPoint: 5,
  roadBuilding: 3,
  yearOfPlenty: 3,
  monopoly: 3,
};

/** Development deck for a game of this many players (RULES §1.5, §1.7). */
export function devDeckCounts(
  playerCount: number,
  own?: Record<DevCard, number> | null,
): Record<DevCard, number> {
  // RULES §1.5 variant (D220): a table's own deck replaces the standard one
  if (own) return own;
  return playerCount > 4 ? LARGE_DEV_DECK_COUNTS : DEV_DECK_COUNTS;
}

/** Limits on a table's own development deck (D220). */
export const OWN_DECK_MAX_PER_KIND = 25;
export const OWN_DECK_MAX_TOTAL = 50;

/** RULES §1.4 */
export const BANK_PER_RESOURCE = 19;

/** RULES §1.8: 5–6 players use 24 cards of each resource. */
export const LARGE_BANK_PER_RESOURCE = 24;

export function bankPerResource(playerCount: number): number {
  return playerCount > 4 ? LARGE_BANK_PER_RESOURCE : BANK_PER_RESOURCE;
}

/** Most players a game can have (5–6 use the large island). */
export const MAX_PLAYERS = 6;

/** RULES §1.6 */
export const PIECES = { roads: 15, settlements: 5, cities: 4 } as const;

export type PortType = 'any' | Resource;

/** Players are identified by their index in `state.players` (0-based). */
export type PlayerId = number;
export type HexId = number;
export type VertexId = number;
export type EdgeId = number;

export function emptyCounts(): ResourceCounts {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

export function counts(partial: Partial<ResourceCounts>): ResourceCounts {
  return { ...emptyCounts(), ...partial };
}

export function totalCards(c: ResourceCounts): number {
  return c.lumber + c.brick + c.wool + c.grain + c.ore;
}

export function hasAtLeast(have: ResourceCounts, need: Partial<ResourceCounts>): boolean {
  return RESOURCES.every((r) => have[r] >= (need[r] ?? 0));
}

/** Moves `amount` from one counts object to another (both mutated; callers pass drafts). */
export function transfer(from: ResourceCounts, to: ResourceCounts, amount: Partial<ResourceCounts>): void {
  for (const r of RESOURCES) {
    const n = amount[r] ?? 0;
    from[r] -= n;
    to[r] += n;
  }
}

export function isResource(x: unknown): x is Resource {
  return typeof x === 'string' && (RESOURCES as readonly string[]).includes(x);
}

/** RULES §1.8 */
export const COSTS = {
  road: { brick: 1, lumber: 1 },
  settlement: { brick: 1, lumber: 1, wool: 1, grain: 1 },
  city: { ore: 3, grain: 2 },
  devCard: { ore: 1, wool: 1, grain: 1 },
} as const satisfies Record<string, Partial<ResourceCounts>>;

/** RULES §1.2: number of two-dice combinations producing each sum. */
export function pips(n: number | null | undefined): number {
  if (n == null || n < 2 || n > 12 || n === 7) return 0;
  return 6 - Math.abs(7 - n);
}
