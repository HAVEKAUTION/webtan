import { describe, expect, it } from 'vitest';
import {
  applyAction,
  classicMap,
  createGame,
  legalActions,
  resolveMap,
  viewFor,
  type GameState,
} from '@webtan/engine';
import { myRates } from './rates';

describe('harbour rates on your cards (RULES §7.2)', () => {
  it('match the engine’s own trade rates once settlements stand on harbours', () => {
    let s: GameState = createGame({}, resolveMap(classicMap(), 'rates'), 'rates');
    // play setup with each player taking a harbour corner when one is open
    for (let i = 0; i < 64 && s.phase.kind === 'setup'; i++) {
      const p = s.turn.active;
      const legal = legalActions(s, p);
      const harbour = legal.settlementVertices.find((v) => s.board.vertexPort[v]);
      const a =
        s.phase.step === 'settlement'
          ? { type: 'buildSettlement' as const, player: p, vertex: harbour ?? legal.settlementVertices[0]! }
          : { type: 'buildRoad' as const, player: p, edge: legal.roadEdges[0]! };
      const r = applyAction(s, a);
      if (!r.ok) throw new Error(r.error.message);
      s = r.state;
    }
    let checked = 0;
    for (const pl of s.players) {
      const engine = legalActions(s, pl.id).tradeRates;
      const mine = myRates(viewFor(s, pl.id), pl.id);
      expect(mine).toEqual(engine);
      if (Object.values(mine).some((x) => x < 4)) checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
