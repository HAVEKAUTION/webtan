import { describe, expect, it } from 'vitest';
import {
  applyAction,
  classicMap,
  createGame,
  legalActions,
  newLog,
  replay,
  DEFAULT_CONFIG,
  type Action,
  type GameLog,
  type GameState,
} from '../../src';
import { deepFreeze } from '../helpers';

/** Plays setup + a few turns (roll, end) with a simple deterministic policy, recording a log. */
function playSome(turns: number): { log: GameLog; state: GameState } {
  const config = { ...DEFAULT_CONFIG };
  const map = classicMap();
  const log = newLog(config, map, 'replay-seed');
  let state = createGame(config, map, log.seed);
  const push = (a: Action) => {
    const r = applyAction(deepFreeze(state), a);
    if (!r.ok) throw new Error(`${a.type}: ${r.error.code}`);
    state = r.state;
    log.actions.push(a);
  };
  while (state.phase.kind === 'setup') {
    const p = state.turn.active;
    const l = legalActions(state, p);
    if (state.phase.step === 'settlement')
      push({ type: 'buildSettlement', player: p, vertex: l.settlementVertices.at(-1)! });
    else push({ type: 'buildRoad', player: p, edge: l.roadEdges[0]! });
  }
  while (state.turn.number <= turns) {
    const p = state.turn.active;
    const ph = state.phase;
    if (ph.kind === 'preRoll') push({ type: 'rollDice', player: p });
    else if (ph.kind === 'discard') {
      const q = Number(Object.keys(ph.pending)[0]);
      let need = ph.pending[q]!;
      const res = { ...state.players[q]!.resources };
      const give = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
      for (const r of ['lumber', 'brick', 'wool', 'grain', 'ore'] as const) {
        const n = Math.min(need, res[r]);
        give[r] = n;
        need -= n;
      }
      push({ type: 'discard', player: q, resources: give });
    } else if (ph.kind === 'moveRobber')
      push({ type: 'moveRobber', player: p, hex: legalActions(state, p).robberHexes[0]! });
    else if (ph.kind === 'steal') push({ type: 'steal', player: p, victim: ph.candidates[0]! });
    else if (ph.kind === 'main') push({ type: 'endTurn', player: p });
    else throw new Error(`unexpected phase ${ph.kind}`);
  }
  return { log, state };
}

describe('replay(log)', () => {
  it('reproduces the exact final state, dice included', () => {
    const { log, state } = playSome(40);
    const r = replay(log);
    expect(r.error).toBeUndefined();
    expect(r.state).toEqual(state);
  });

  it('survives a JSON round trip (save/load, bug reports)', () => {
    const { log, state } = playSome(20);
    const loaded = JSON.parse(JSON.stringify(log)) as GameLog;
    const r = replay(loaded);
    expect(r.error).toBeUndefined();
    expect(JSON.parse(JSON.stringify(r.state))).toEqual(JSON.parse(JSON.stringify(state)));
  });

  it('reports the first failing action and stops there', () => {
    const { log } = playSome(3);
    const bad: GameLog = {
      ...log,
      actions: [...log.actions.slice(0, 5), { type: 'rollDice', player: 99 }, ...log.actions.slice(5)],
    };
    const r = replay(bad);
    expect(r.error?.index).toBe(5);
    expect(r.error?.error.code).toBe('INVALID_ACTION');
    expect(r.state.actionCount).toBe(5);
  });

  it('collects the events of every applied action', () => {
    const { log } = playSome(5);
    const r = replay(log);
    expect(r.events.filter((e) => e.type === 'DiceRolled').length).toBeGreaterThanOrEqual(5);
    expect(r.events.filter((e) => e.type === 'SettlementBuilt')).toHaveLength(8);
  });

  it('applyAction never mutates its (deep-frozen) input', () => {
    // playSome deep-freezes every state before applying; reaching here means no mutation was attempted.
    expect(() => playSome(30)).not.toThrow();
  });

  it('malformed actions are rejected without throwing', () => {
    const s = createGame({}, classicMap(), 'x');
    for (const junk of [
      null,
      5,
      'roll',
      {},
      { type: 'nope', player: 0 },
      { type: 'rollDice' },
      { type: 'buildRoad', player: 0, edge: -1 },
      { type: 'buildRoad', player: 0, edge: 1e9 },
      { type: 'discard', player: 0, resources: { gold: 1 } },
      { type: 'discard', player: 0, resources: { ore: -1 } },
      { type: 'playYearOfPlenty', player: 0, resources: ['ore', 'ore', 'ore'] },
    ]) {
      const r = applyAction(s, junk as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('INVALID_ACTION');
    }
  });
});
