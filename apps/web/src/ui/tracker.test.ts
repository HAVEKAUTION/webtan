import { describe, expect, it } from 'vitest';
import { emptyCounts, type GameEvent } from '@webtan/engine';
import { estimate, trackHands } from './tracker';

const c = (o: Partial<Record<'lumber' | 'brick' | 'wool' | 'grain' | 'ore', number>>) => ({
  ...emptyCounts(),
  ...o,
});

describe('card tracker (D140): only what the whole table has seen', () => {
  it('follows production, builds, bank and player trades exactly', () => {
    const ev: GameEvent[] = [
      { type: 'SetupResources', player: 0, resources: c({ lumber: 1, brick: 1, grain: 1 }) },
      { type: 'ResourcesProduced', player: 0, resources: c({ lumber: 1, brick: 1 }) },
      { type: 'RoadBuilt', player: 0, edge: 3, free: false },
      { type: 'BankTraded', player: 0, give: 'lumber', giveCount: 0, get: 'ore' },
      { type: 'TradeCompleted', from: 0, with: 1, give: c({ grain: 1 }), get: c({ wool: 1 }) },
    ];
    const [a, b] = trackHands(ev, 2);
    expect(a!.known).toEqual(c({ lumber: 1, brick: 1, wool: 1, ore: 1 }));
    expect(b!.known).toEqual(c({ grain: 1 })); // and a wool they never had: clamped, not negative
    const e = estimate(a!, 4);
    expect(e.unsure).toBe(0);
    expect(e.range.wool).toEqual({ min: 1, max: 1 });
  });

  it('a hidden steal: the thief gains an unknown card, the victim one of theirs becomes uncertain', () => {
    const ev: GameEvent[] = [
      { type: 'ResourcesProduced', player: 1, resources: c({ ore: 2, wool: 1 }) },
      { type: 'CardStolen', thief: 0, victim: 1, resource: null, random: true },
    ];
    const [thief, victim] = trackHands(ev, 2);
    expect(estimate(thief!, 1)).toMatchObject({ unsure: 1, range: { ore: { min: 0, max: 1 } } });
    const v = estimate(victim!, 2);
    expect(v.range.ore).toEqual({ min: 1, max: 2 });
    expect(v.range.wool).toEqual({ min: 0, max: 1 });
  });

  it('Monopoly empties everyone else of that resource', () => {
    const ev: GameEvent[] = [
      { type: 'ResourcesProduced', player: 1, resources: c({ grain: 3, ore: 1 }) },
      { type: 'MonopolyTaken', player: 0, resource: 'grain', total: 3 },
    ];
    const [m, v] = trackHands(ev, 2);
    expect(m!.known.grain).toBe(3);
    expect(v!.known).toEqual(c({ ore: 1 }));
  });
});
