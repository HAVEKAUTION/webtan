import { describe, expect, it } from 'vitest';
import { heuristicBot, playBotGame, totalCards } from '../../src';
import { tradePlan } from '../../src/bots/heuristic';

const rates = { lumber: 4, brick: 4, wool: 4, grain: 4, ore: 4 };
const bank = { lumber: 19, brick: 19, wool: 19, grain: 19, ore: 19 };

describe('RULES §6.1 bots spend big hands instead of waiting for a 7', () => {
  it('plans several bank trades when the surplus covers the whole build', () => {
    // the owner's game: 8 brick, 1 wool, 4 grain, no ore: a city needs 3 ore, only 2 trades possible
    const hand = { lumber: 0, brick: 8, wool: 1, grain: 4, ore: 0 };
    expect(tradePlan(hand, bank, rates, { grain: 2, ore: 3 })).toBeNull();
    // ...but a development card (1 ore) is reachable with one trade
    expect(tradePlan(hand, bank, rates, { wool: 1, grain: 1, ore: 1 })).toEqual(['brick', 'ore']);
    expect(tradePlan({ ...hand, ore: 1 }, bank, rates, { wool: 1, grain: 1, ore: 1 })).toBe('none');
    // two missing cards from two different surpluses
    expect(
      tradePlan({ lumber: 0, brick: 0, wool: 4, grain: 4, ore: 0 }, bank, rates, { lumber: 1, brick: 1 }),
    ).toEqual(['wool', 'lumber']);
  });

  it('never trades away what the build itself needs, nor asks an empty bank', () => {
    expect(
      tradePlan({ lumber: 0, brick: 4, wool: 0, grain: 0, ore: 0 }, bank, rates, { lumber: 1, brick: 1 }),
    ).toBeNull();
    expect(
      tradePlan({ lumber: 0, brick: 5, wool: 0, grain: 0, ore: 0 }, { ...bank, lumber: 0 }, rates, {
        lumber: 1,
        brick: 1,
      }),
    ).toBeNull();
  });

  it('across 40 bot games, hands over 12 cards at the start of a turn are rare (under 2%)', () => {
    let seen = 0;
    let big = 0;
    for (let i = 0; i < 40; i++) {
      playBotGame({
        seed: `spend-${i}`,
        bots: [heuristicBot],
        check: (s) => {
          if (s.phase.kind !== 'preRoll') return null;
          for (const p of s.players) {
            seen++;
            if (totalCards(p.resources) > 12) big++;
          }
          return null;
        },
      });
    }
    expect(big / seen).toBeLessThan(0.02);
  });
});
