/**
 * Card tracker (owner list: "optional card tracker", D140). Works out what each player is holding from what the
 * whole table has seen: production, builds, trades, discards, Year of Plenty, Monopoly. Steals between two other
 * players hide which card moved; those become "unknown" cards for the thief and an unknown loss for the victim, and
 * the true hand size (public) settles how many of their known cards are really still there. Pure and tested.
 */
import {
  COSTS,
  RESOURCES,
  emptyCounts,
  type GameEvent,
  type Resource,
  type ResourceCounts,
} from '@webtan/engine';

export interface TrackedHand {
  /** Cards we saw them get and not yet spend, by type (an upper bound once unknown losses happen). */
  known: ResourceCounts;
  /** Cards they got without the table seeing which (stolen by them). */
  unknown: number;
}

export function trackHands(events: readonly GameEvent[], players: number): TrackedHand[] {
  const hands: TrackedHand[] = Array.from({ length: players }, () => ({ known: emptyCounts(), unknown: 0 }));
  const gain = (p: number, rs: Partial<ResourceCounts>) => {
    const h = hands[p];
    if (h) for (const r of RESOURCES) h.known[r] += rs[r] ?? 0;
  };
  const lose = (p: number, rs: Partial<ResourceCounts>) => {
    const h = hands[p];
    if (!h) return;
    for (const r of RESOURCES) {
      let k = rs[r] ?? 0;
      const fromKnown = Math.min(h.known[r], k);
      h.known[r] -= fromKnown;
      k -= fromKnown;
      h.unknown = Math.max(0, h.unknown - k); // they spent cards we had only as "unknown"
    }
  };
  const one = (r: Resource, n = 1): Partial<ResourceCounts> => ({ [r]: n });
  for (const e of events) {
    switch (e.type) {
      case 'SetupResources':
      case 'ResourcesProduced':
      case 'YearOfPlentyTaken':
        gain(e.player, e.resources);
        break;
      case 'Discarded':
        lose(e.player, e.resources);
        break;
      case 'SettlementBuilt':
        if (!e.free) lose(e.player, COSTS.settlement);
        break;
      case 'RoadBuilt':
        if (!e.free) lose(e.player, COSTS.road);
        break;
      case 'CityBuilt':
        lose(e.player, COSTS.city);
        break;
      case 'DevCardBought':
        lose(e.player, COSTS.devCard);
        break;
      case 'BankTraded':
        lose(e.player, one(e.give, e.giveCount));
        gain(e.player, one(e.get));
        break;
      case 'TradeCompleted':
        lose(e.from, e.give);
        gain(e.with, e.give);
        lose(e.with, e.get);
        gain(e.from, e.get);
        break;
      case 'CardStolen':
        if (e.resource) {
          lose(e.victim, one(e.resource));
          gain(e.thief, one(e.resource));
        } else {
          hands[e.thief]!.unknown++;
          // the victim's loss is unseen: their real hand size settles it (estimate)
        }
        break;
      case 'MonopolyTaken':
        hands.forEach((h, p) => {
          if (p !== e.player) h.known[e.resource] = 0;
        });
        gain(e.player, one(e.resource, e.total));
        break;
    }
  }
  return hands;
}

export interface Estimate {
  /** Fewest and most of each resource they can be holding. */
  range: Record<Resource, { min: number; max: number }>;
  /** Cards whose type nobody but them knows. */
  unsure: number;
}

/** What a tracked hand means, given their real (public) number of cards. */
export function estimate(h: TrackedHand, total: number): Estimate {
  const knownSum = RESOURCES.reduce((n, r) => n + h.known[r], 0);
  // cards we counted that have left their hand unseen (stolen from them)
  const gone = Math.max(0, knownSum + h.unknown - total);
  const unknownLeft = Math.min(h.unknown, total);
  const range = {} as Estimate['range'];
  for (const r of RESOURCES) {
    const max = Math.min(total, h.known[r] + unknownLeft);
    range[r] = { min: Math.max(0, h.known[r] - gone), max };
  }
  return { range, unsure: gone + unknownLeft };
}
