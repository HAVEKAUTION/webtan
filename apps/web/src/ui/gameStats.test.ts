import { describe, expect, it } from 'vitest';
import { generateMap, heuristicBot, playBotGame, replay, type GameEvent } from '@webtan/engine';
import { gameStats, highlights } from './gameStats';

const r = (o: Partial<Record<'lumber' | 'brick' | 'wool' | 'grain' | 'ore', number>>) => ({
  lumber: 0,
  brick: 0,
  wool: 0,
  grain: 0,
  ore: 0,
  ...o,
});

describe('end-of-game stats (D225)', () => {
  it('counts each kind of event for the right player', () => {
    const ev: GameEvent[] = [
      { type: 'ResourcesProduced', player: 0, resources: r({ ore: 2, grain: 1 }) },
      { type: 'ResourcesProduced', player: 1, resources: r({ wool: 1 }) },
      { type: 'CardStolen', thief: 1, victim: 0, resource: 'ore', random: false },
      { type: 'Discarded', player: 0, resources: r({ brick: 4 }) },
      { type: 'TradeCompleted', from: 0, with: 1, give: r({ ore: 1 }), get: r({ wool: 1 }) },
      { type: 'DiceRolled', player: 1, dice: [3, 4], total: 7 },
      { type: 'RoadBuilt', player: 1, edge: 3, free: false },
    ];
    const s = gameStats(ev, 2);
    expect(s[0]).toMatchObject({ fromDice: 3, robbedOf: 1, discarded: 4, trades: 1 });
    expect(s[1]).toMatchObject({ fromDice: 1, stole: 1, trades: 1, sevens: 1, built: 1 });
    const h = highlights(s);
    expect(h.find((x) => x.title === 'Best harvest')).toMatchObject({
      players: [0],
      text: '3 cards from the dice',
    });
    expect(h.find((x) => x.title === 'Thief')).toMatchObject({ players: [1], text: '1 card stolen' });
    expect(h.find((x) => x.title === 'Trader')).toBeUndefined(); // both tied: says nothing
  });

  it('a whole bot game gives sensible totals', () => {
    const g = playBotGame({
      seed: 'stats-1',
      bots: [heuristicBot],
      map: generateMap('randomConstrained', 'stats-1'),
      config: { playerCount: 4 },
    });
    const s = gameStats(replay(g.log).events, 4);
    expect(s).toHaveLength(4);
    const built = s.reduce((a, p) => a + p.built, 0);
    expect(built).toBeGreaterThanOrEqual(16); // at least the 8 setup settlements and 8 roads
    expect(highlights(s).length).toBeGreaterThan(0);
  });
});
