/** Shared helpers for rule handlers. Handlers receive a *draft* (a private copy) and may mutate it. */
import type { ActionOf, ActionType } from '../actions';
import { ruleError, type RuleError } from '../errors';
import type { GameEvent } from '../events';
import type { Rng } from '../rng';
import type { GameState, Phase, PlayerState } from '../state';
import { PIECES, RESOURCES, type PlayerId, type Resource, type ResourceCounts } from '../types';

export interface Ctx {
  events: GameEvent[];
  rng: Rng;
}

export type Handler<T extends ActionType> = (s: GameState, a: ActionOf<T>, ctx: Ctx) => RuleError | void;

/** Copies every mutable part of a state. The board (static) is shared by reference. */
export function cloneState(s: GameState): GameState {
  return {
    ...s,
    turnOrder: s.turnOrder.slice(),
    vertices: s.vertices.slice(),
    edges: s.edges.slice(),
    players: s.players.map(clonePlayer),
    bank: { ...s.bank },
    devDeck: s.devDeck.slice(),
    ...(s.diceDeck ? { diceDeck: s.diceDeck.slice() } : {}),
    phase: clonePhase(s.phase),
    turn: { ...s.turn, dice: s.turn.dice ? [s.turn.dice[0], s.turn.dice[1]] : null },
    awards: { ...s.awards },
    tradeOffer: s.tradeOffer
      ? {
          ...s.tradeOffer,
          give: { ...s.tradeOffer.give },
          get: { ...s.tradeOffer.get },
          to: s.tradeOffer.to.slice(),
          responses: { ...s.tradeOffer.responses },
          counters: Object.fromEntries(
            Object.entries(s.tradeOffer.counters ?? {}).map(([k, c]) => [
              k,
              { give: { ...c!.give }, get: { ...c!.get } },
            ]),
          ),
        }
      : null,
    rng: [s.rng[0], s.rng[1], s.rng[2], s.rng[3]],
    stats: {
      rolls: s.stats.rolls.slice(),
      rollsBy: s.stats.rollsBy.map((r) => r.slice()),
      ...(s.stats.recent ? { recent: s.stats.recent.slice() } : {}),
    },
  };
}

function clonePlayer(p: PlayerState): PlayerState {
  return {
    ...p,
    resources: { ...p.resources },
    devCards: p.devCards.slice(),
    newDevCards: p.newDevCards.slice(),
    playedDevCards: p.playedDevCards.slice(),
    supply: { ...p.supply },
  };
}

function clonePhase(p: Phase): Phase {
  switch (p.kind) {
    case 'discard':
      return { kind: 'discard', pending: { ...p.pending } };
    case 'steal':
      return { ...p, candidates: p.candidates.slice() };
    default:
      return { ...p };
  }
}

export function player(s: GameState, id: PlayerId): PlayerState {
  return s.players[id]!;
}

export function requireActive(s: GameState, id: PlayerId): RuleError | undefined {
  if (s.turn.active !== id) return ruleError('NOT_YOUR_TURN', "It's not your turn.");
  return undefined;
}

export function wrongPhase(s: GameState, what: string): RuleError {
  if (s.phase.kind === 'preRoll') return ruleError('MUST_ROLL_FIRST', `Roll the dice before you ${what}.`);
  return ruleError('WRONG_PHASE', `You can't ${what} right now.`);
}

/** Where building and buying are allowed: the active player's main phase, or their part of §4.4. */
export function canBuildNow(s: GameState): boolean {
  return s.phase.kind === 'main' || s.phase.kind === 'specialBuild';
}

/** RULES §4.4 (D267): this game has the special building phase between turns. */
export function hasSpecialBuild(s: GameState): boolean {
  return s.config.specialBuild === true && s.players.length >= 5;
}

/** The next seat after `p` in turn order. */
export function nextSeat(s: GameState, p: PlayerId): PlayerId {
  return s.turnOrder[(s.turnOrder.indexOf(p) + 1) % s.turnOrder.length]!;
}

/** Phase to return to after a robber/road-building interlude. */
export function resumePhase(s: GameState): Phase {
  return s.turn.rolled ? { kind: 'main' } : { kind: 'preRoll' };
}

export function pay(s: GameState, id: PlayerId, cost: Partial<ResourceCounts>): void {
  const p = player(s, id);
  for (const r of RESOURCES) {
    const n = cost[r] ?? 0;
    p.resources[r] -= n;
    s.bank[r] += n;
  }
}

export function canAfford(s: GameState, id: PlayerId, cost: Partial<ResourceCounts>): boolean {
  const p = player(s, id);
  return RESOURCES.every((r) => p.resources[r] >= (cost[r] ?? 0));
}

/** Pays from the bank up to what it has; returns what was actually given. */
export function giveFromBank(s: GameState, id: PlayerId, want: Partial<ResourceCounts>): ResourceCounts {
  const p = player(s, id);
  const got = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
  for (const r of RESOURCES) {
    const n = Math.min(want[r] ?? 0, s.bank[r]);
    s.bank[r] -= n;
    p.resources[r] += n;
    got[r] = n;
  }
  return got;
}

/** RULES §7.1–7.2: best trade rate for giving resource `r`. */
export function tradeRate(s: GameState, id: PlayerId, r: Resource): number {
  let rate = 4;
  const vp = s.board.vertexPort;
  for (let v = 0; v < s.vertices.length; v++) {
    const b = s.vertices[v];
    if (!b || b.owner !== id) continue;
    const port = vp[v];
    if (port === r) return 2;
    if (port === 'any') rate = 3;
  }
  return rate;
}

/** RULES §11.1. Public points exclude hidden Victory Point cards. */
export function publicPoints(s: GameState, id: PlayerId): number {
  const p = player(s, id);
  const settlements = PIECES.settlements - p.supply.settlements;
  const cities = PIECES.cities - p.supply.cities;
  let vp = settlements + 2 * cities;
  if (s.awards.longestRoad === id) vp += 2;
  if (s.awards.largestArmy === id) vp += 2;
  return vp;
}

export function hiddenPoints(s: GameState, id: PlayerId): number {
  const p = player(s, id);
  return [...p.devCards, ...p.newDevCards].filter((c) => c === 'victoryPoint').length;
}

/** RULES §11.2 with §3.5: the points this player needs to win (the target plus any seat-bid handicap). */
export function pointsToWin(s: Pick<GameState, 'config' | 'handicap'>, id: PlayerId): number {
  return s.config.victoryPoints + (s.handicap?.[id] ?? 0);
}

export function totalPoints(s: GameState, id: PlayerId): number {
  return publicPoints(s, id) + hiddenPoints(s, id);
}

export function cancelOffer(
  s: GameState,
  ctx: Ctx,
  reason: 'built' | 'cardPlayed' | 'turnEnded' | 'replaced',
): void {
  if (s.tradeOffer) {
    s.tradeOffer = null;
    ctx.events.push({ type: 'TradeCancelled', reason });
  }
}

export function isPlayerId(s: GameState, x: unknown): x is PlayerId {
  return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < s.players.length;
}
