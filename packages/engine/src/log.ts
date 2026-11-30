/** GameLog and replay (ARCHITECTURE.md "Core idea"). */
import type { Action } from './actions';
import { applyAction } from './apply';
import { createGame } from './create';
import type { RuleError } from './errors';
import type { GameEvent } from './events';
import type { ResolvedMapDef } from './maps/types';
import type { GameConfig, GameState } from './state';
import { ENGINE_VERSION } from './version';

export interface GameLog {
  engineVersion: string;
  config: GameConfig;
  map: ResolvedMapDef;
  seed: string;
  actions: Action[];
}

export interface ReplayResult {
  state: GameState;
  /** Events of every successfully applied action, in order. */
  events: GameEvent[];
  /** Index of the first action that failed (nothing after it is applied). */
  error?: { index: number; action: Action; error: RuleError };
}

export function newLog(config: GameConfig, map: ResolvedMapDef, seed: string): GameLog {
  return { engineVersion: ENGINE_VERSION, config, map, seed, actions: [] };
}

export function replay(log: GameLog): ReplayResult {
  let state = createGame(log.config, log.map, log.seed);
  const events: GameEvent[] = [];
  for (let i = 0; i < log.actions.length; i++) {
    const action = log.actions[i]!;
    const r = applyAction(state, action);
    if (!r.ok) return { state, events, error: { index: i, action, error: r.error } };
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}
