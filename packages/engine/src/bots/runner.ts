/**
 * Plays a full game with bots. Used by fuzzing, tests and (later) the web app's bot seats.
 * Pure: no console, no clocks. Bot randomness comes from its own RNG seeded from `${seed}#bots`.
 */
import type { Action } from '../actions';
import { applyAction } from '../apply';
import { createGame } from '../create';
import type { RuleError } from '../errors';
import { actorsFor, legalActions } from '../legal';
import { newLog, type GameLog } from '../log';
import { generateMap, mapSizeFor } from '../maps/generate';
import type { BiomeId } from '../maps/biomes';
import type { MapKind, ResolvedMapDef } from '../maps/types';
import { Rng, seedRng } from '../rng';
import { DEFAULT_CONFIG, type GameConfig, type GameState } from '../state';
import type { PlayerId } from '../types';
import { viewFor } from '../view';
import type { Bot } from './common';

/** Who should act next when several may (discarders, then trade responders, then the active player). */
export function nextActor(s: GameState): PlayerId | null {
  const actors = actorsFor(s);
  if (actors.length === 0) return null;
  if (s.phase.kind === 'discard' || s.phase.kind === 'bidding') return actors[0]!;
  const others = actors.filter((p) => p !== s.turn.active);
  return others[0] ?? s.turn.active;
}

export interface BotGameOptions {
  seed: string;
  mapKind?: MapKind;
  /** Play on exactly this board (overrides mapKind and biome). */
  map?: ResolvedMapDef;
  /** Tile mix for a random island (default standard). */
  biome?: BiomeId;
  config?: Partial<GameConfig>;
  bots: Bot[];
  /** Safety net: a game still running after this many turns is a failure. */
  maxTurns?: number;
  /** Safety net: more than this many actions in one turn is a failure (a bot loop). */
  maxActionsPerTurn?: number;
  /** Called after every successful action; return a string to abort with that failure. */
  check?: (state: GameState, action: Action, index: number) => string | null | undefined;
}

export type BotGameFailure =
  | { kind: 'illegal'; index: number; action: Action; error: RuleError }
  | { kind: 'botThrew'; index: number; message: string }
  | { kind: 'invariant'; index: number; action: Action; message: string }
  | { kind: 'turnCap' | 'actionCap'; index: number };

export interface BotGameResult {
  log: GameLog;
  state: GameState;
  failure?: BotGameFailure;
}

export function playBotGame(opts: BotGameOptions): BotGameResult {
  const config: GameConfig = { ...DEFAULT_CONFIG, specialBuild: true, ...opts.config };
  const map =
    opts.map ??
    generateMap(opts.mapKind ?? config.numberPlacement, opts.seed, {
      biome: opts.biome ?? 'standard',
      size: mapSizeFor(config.playerCount),
    });
  const log = newLog(config, map, opts.seed);
  let state = createGame(config, map, opts.seed);
  const rng = new Rng(seedRng(`${opts.seed}#bots`));
  const maxTurns = opts.maxTurns ?? 1500;
  const maxPerTurn = opts.maxActionsPerTurn ?? 400;
  let turnSeen = state.turn.number;
  let actionsThisTurn = 0;

  for (;;) {
    const p = nextActor(state);
    if (p === null) return { log, state };
    const index = log.actions.length;
    if (state.turn.number > maxTurns) return { log, state, failure: { kind: 'turnCap', index } };
    if (state.turn.number !== turnSeen) {
      turnSeen = state.turn.number;
      actionsThisTurn = 0;
    }
    if (++actionsThisTurn > maxPerTurn) return { log, state, failure: { kind: 'actionCap', index } };

    let action: Action;
    try {
      action = opts.bots[p % opts.bots.length]!(viewFor(state, p), legalActions(state, p), rng);
    } catch (e) {
      return {
        log,
        state,
        failure: { kind: 'botThrew', index, message: e instanceof Error ? e.message : String(e) },
      };
    }
    const r = applyAction(state, action);
    if (!r.ok) return { log, state, failure: { kind: 'illegal', index, action, error: r.error } };
    state = r.state;
    log.actions.push(action);
    const problem = opts.check?.(state, action, index);
    if (problem) return { log, state, failure: { kind: 'invariant', index, action, message: problem } };
  }
}
