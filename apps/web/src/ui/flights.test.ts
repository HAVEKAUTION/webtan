import { describe, expect, it } from 'vitest';
import {
  applyAction,
  classicMap,
  createGame,
  resolveMap,
  timeoutAction,
  actorsFor,
  legalActions,
  viewFor,
  Rng,
  seedRng,
  type GameState,
  type GameEvent,
} from '@webtan/engine';
import { flightsFor } from './flights';

function playUntilProduction(): { before: GameState; after: GameState; events: GameEvent[]; total: number } {
  let s = createGame({}, resolveMap(classicMap(), 'f'), 'f');
  const rng = new Rng(seedRng('f'));
  for (let i = 0; i < 2000; i++) {
    const p = actorsFor(s)[0]!;
    const r = applyAction(s, timeoutAction(viewFor(s, p), legalActions(s, p), rng));
    if (!r.ok) throw new Error(r.error.message);
    const roll = r.events.find((e) => e.type === 'DiceRolled');
    if (roll && roll.type === 'DiceRolled' && r.events.some((e) => e.type === 'ResourcesProduced'))
      return { before: s, after: r.state, events: r.events, total: roll.total };
    s = r.state;
  }
  throw new Error('no production');
}

describe('resource cards fly from tile to banner (owner 2026-12-01)', () => {
  it('one card per settlement and two per city on each producing tile, matching what was paid', () => {
    const { after, events, total } = playUntilProduction();
    const flights = flightsFor(viewFor(after, 'spectator'), total, events);
    const paid = new Map<string, number>();
    for (const e of events)
      if (e.type === 'ResourcesProduced')
        for (const [r, n] of Object.entries(e.resources)) if (n > 0) paid.set(`${e.player}:${r}`, n);
    const flown = new Map<string, number>();
    for (const f of flights)
      flown.set(`${f.player}:${f.resource}`, (flown.get(`${f.player}:${f.resource}`) ?? 0) + 1);
    expect(flown).toEqual(paid);
  });

  it('nothing flies from under the robber', () => {
    const { after, events, total } = playUntilProduction();
    const view = viewFor(after, 'spectator');
    for (const f of flightsFor(view, total, events)) expect(f.hex).not.toBe(view.robberHex);
  });
});
