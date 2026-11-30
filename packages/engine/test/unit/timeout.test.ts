import { describe, expect, it } from 'vitest';
import {
  Rng,
  applyAction,
  classicMap,
  createGame,
  heuristicBot,
  legalActions,
  nextActor,
  resolveMap,
  seedRng,
  timeoutAction,
  totalCards,
  viewFor,
  type GameState,
} from '../../src';

describe('turn timer: timeoutAction (owner request)', () => {
  it('is always legal, keeps games moving, and never spends cards except a required discard', () => {
    for (let g = 0; g < 6; g++) {
      let s: GameState = createGame({}, resolveMap(classicMap(), `to-${g}`), `to-${g}`);
      const rng = new Rng(seedRng(`to-bots-${g}`));
      for (let i = 0; i < 600 && s.winner === null; i++) {
        const p = nextActor(s);
        if (p === null) break;
        const timedOut = rng.int(3) === 0; // a third of all decisions time out
        const view = viewFor(s, p);
        const legal = legalActions(s, p);
        const a = (timedOut ? timeoutAction : heuristicBot)(view, legal, rng);
        if (timedOut) {
          expect([
            'buildSettlement',
            'buildRoad',
            'discard',
            'respondTrade',
            'rollDice',
            'randomRobber',
            'moveRobber', // after a Knight: chosen like a bot, never random (RULES §6.5)
            'steal',
            'stealRandom',
            'cancelTrade',
            'endTurn',
          ]).toContain(a.type);
          if (a.type === 'respondTrade') expect(a.accept).toBe(false);
        }
        const before = totalCards(s.players[p]!.resources);
        const r = applyAction(s, a);
        expect(r.ok, JSON.stringify(a)).toBe(true);
        if (!r.ok) return;
        if (timedOut && a.type !== 'discard' && a.type !== 'rollDice' && a.type !== 'buildSettlement')
          expect(totalCards(r.state.players[p]!.resources)).toBeGreaterThanOrEqual(before);
        s = r.state;
      }
    }
  });

  it('ends the turn in the main phase and rolls before it', () => {
    let s = createGame({}, resolveMap(classicMap(), 't'), 't');
    const rng = new Rng(seedRng('t'));
    while (s.phase.kind === 'setup') {
      const p = nextActor(s)!;
      s = (applyAction(s, heuristicBot(viewFor(s, p), legalActions(s, p), rng)) as { state: GameState })
        .state;
    }
    const p = s.turn.active;
    expect(timeoutAction(viewFor(s, p), legalActions(s, p), rng)).toEqual({ type: 'rollDice', player: p });
  });
});
