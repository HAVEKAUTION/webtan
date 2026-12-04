import { describe, expect, it } from 'vitest';
import { checkInvariants, generateMap, heuristicBot, playBotGame, totalCards } from '../../src';
import { act, autoSetup, corner, hexAt, newGame, scenario } from '../helpers';

/** The classic layout: Pasture 2 at (1,-2), Fields 12 at (-1,-1). */
function onTwelve(config: Parameters<typeof scenario>[0]) {
  const base = scenario().build();
  const h = hexAt(base, -1, -1);
  return scenario(config)
    .settlement(0, corner(base, h, 0))
    .turn(0, false);
}

describe('rule extras (D220)', () => {
  it('RULES §5.4 variant: a roll of 2 pays the 12 tiles too, and a 12 the 2s', () => {
    const plain = act(onTwelve({}).rollTo(2).build(), { type: 'rollDice', player: 0 });
    expect(plain.players[0]!.resources.grain).toBe(0);
    const paired = act(onTwelve({ pairedExtremes: true }).rollTo(2).build(), { type: 'rollDice', player: 0 });
    expect(paired.players[0]!.resources.grain).toBe(1);
    const twelve = act(onTwelve({ pairedExtremes: true }).rollTo(12).build(), {
      type: 'rollDice',
      player: 0,
    });
    expect(twelve.players[0]!.resources.grain).toBe(1);
    // any other number is unchanged
    const three = act(onTwelve({ pairedExtremes: true }).rollTo(3).build(), { type: 'rollDice', player: 0 });
    expect(three.players[0]!.resources.grain).toBe(0);
  });

  it('RULES §3.3 variant: with starting resources from both settlements, everyone starts with more', () => {
    const second = autoSetup(newGame());
    const both = autoSetup(newGame({ startingResources: 'both' }));
    const cards = (s: typeof second) => s.players.map((p) => totalCards(p.resources));
    for (let p = 0; p < 4; p++) expect(cards(both)[p]!).toBeGreaterThanOrEqual(cards(second)[p]!);
    expect(cards(both).reduce((a, b) => a + b)).toBeGreaterThan(cards(second).reduce((a, b) => a + b));
    expect(checkInvariants(both)).toEqual([]);
  });

  it('RULES §1.5 variant: a table can play its own development deck, within limits', () => {
    const own = { knight: 0, roadBuilding: 0, yearOfPlenty: 0, monopoly: 3, victoryPoint: 0 };
    const s = newGame({ devCardMix: own });
    expect(s.devDeck).toEqual(['monopoly', 'monopoly', 'monopoly']);
    expect(checkInvariants(s)).toEqual([]);
    expect(() => newGame({ devCardMix: { ...own, knight: 99 } })).toThrow(/0-25/);
    expect(() => newGame({ devCardMix: { ...own, knight: 20, victoryPoint: 20, monopoly: 20 } })).toThrow(
      /at most 50/,
    );
    expect(() => newGame({ devCardMix: { ...own, knight: -1 } })).toThrow();
  });

  it('bots play whole games with every extra on, and nothing leaks or goes missing', () => {
    const deck = { knight: 6, roadBuilding: 4, yearOfPlenty: 4, monopoly: 1, victoryPoint: 3 };
    for (const seed of ['x1', 'x2', 'x3']) {
      const g = playBotGame({
        seed,
        bots: [heuristicBot],
        map: generateMap('randomConstrained', seed),
        config: { pairedExtremes: true, startingResources: 'both', devCardMix: deck },
        check: (s) => checkInvariants(s)[0] ?? null,
      });
      expect(g.failure).toBeUndefined();
      expect(g.state.winner).not.toBeNull();
    }
  });
});
