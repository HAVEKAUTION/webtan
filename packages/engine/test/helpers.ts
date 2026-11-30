/** Test helpers: build scenarios quickly without breaking conservation invariants. */
import { expect } from 'vitest';
import {
  applyAction,
  classicMap,
  createGame,
  legalActions,
  Rng,
  seedRng,
  type Action,
  type GameConfig,
  type GameEvent,
  type GameState,
  type PlayerId,
  type ResourceCounts,
  type RngState,
  type RuleErrorCode,
  type DevCard,
  RESOURCES,
} from '../src';
import { cloneState } from '../src/rules/common';
import { updateLongestRoad } from '../src/rules/awards';

export function newGame(config: Partial<GameConfig> = {}, seed = 'test'): GameState {
  return createGame({ randomSeatOrder: false, ...config }, classicMap(), seed);
}

export function act(s: GameState, a: Action): GameState {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`Expected ${a.type} to succeed, got ${r.error.code}: ${r.error.message}`);
  return r.state;
}

export function actEvents(s: GameState, a: Action): { state: GameState; events: GameEvent[] } {
  const r = applyAction(s, a);
  if (!r.ok) throw new Error(`Expected ${a.type} to succeed, got ${r.error.code}: ${r.error.message}`);
  return { state: r.state, events: r.events };
}

export function expectError(s: GameState, a: Action, code: RuleErrorCode): void {
  const r = applyAction(s, a);
  expect(r.ok ? 'ok' : r.error.code).toBe(code);
}

/** Runs setup by always taking the first legal spot. Deterministic. */
export function autoSetup(s: GameState): GameState {
  while (s.phase.kind === 'setup') {
    const p = s.turn.active;
    const l = legalActions(s, p);
    if (s.phase.step === 'settlement')
      s = act(s, { type: 'buildSettlement', player: p, vertex: l.settlementVertices[0]! });
    else s = act(s, { type: 'buildRoad', player: p, edge: l.roadEdges[0]! });
  }
  return s;
}

/** Finds an RNG state whose next two dice sum to `total`. */
export function rngForRoll(total: number): RngState {
  for (let i = 0; ; i++) {
    const st = seedRng(`roll-${i}`);
    const r = new Rng(st);
    if (r.die() + r.die() === total) return st;
  }
}

/** Mutating scenario builder over a private copy. Keeps bank + hands == 19 by taking from/returning to the bank. */
export class Scenario {
  s: GameState;
  constructor(s: GameState) {
    this.s = cloneState(s);
  }
  static classic(config: Partial<GameConfig> = {}) {
    return new Scenario(newGame(config));
  }
  setupDone() {
    this.s = cloneState(autoSetup(this.s));
    return this;
  }
  /** Sets the player's hand exactly (returns their old cards to the bank). */
  hand(p: PlayerId, c: Partial<ResourceCounts>) {
    const pl = this.s.players[p]!;
    for (const r of RESOURCES) {
      this.s.bank[r] += pl.resources[r];
      pl.resources[r] = 0;
    }
    return this.give(p, c);
  }
  give(p: PlayerId, c: Partial<ResourceCounts>) {
    for (const r of RESOURCES) {
      const n = c[r] ?? 0;
      if (this.s.bank[r] < n) throw new Error(`bank lacks ${r}`);
      this.s.bank[r] -= n;
      this.s.players[p]!.resources[r] += n;
    }
    return this;
  }
  emptyHands() {
    for (const pl of this.s.players) this.hand(pl.id, {});
    return this;
  }
  settlement(p: PlayerId, v: number, kind: 'settlement' | 'city' = 'settlement') {
    if (this.s.vertices[v]) throw new Error(`vertex ${v} occupied`);
    this.s.vertices[v] = { owner: p, kind };
    if (kind === 'city') this.s.players[p]!.supply.cities -= 1;
    else this.s.players[p]!.supply.settlements -= 1;
    return this.recompute();
  }
  road(p: PlayerId, ...edges: number[]) {
    for (const e of edges) {
      if (this.s.edges[e] !== null) throw new Error(`edge ${e} occupied`);
      this.s.edges[e] = p;
      this.s.players[p]!.supply.roads -= 1;
    }
    return this.recompute();
  }
  /** Moves dev cards from the deck into a hand. `fresh` = bought this turn. */
  devCards(p: PlayerId, cards: DevCard[], fresh = false) {
    for (const c of cards) {
      const i = this.s.devDeck.lastIndexOf(c);
      if (i < 0) throw new Error(`no ${c} in deck`);
      this.s.devDeck.splice(i, 1);
      (fresh ? this.s.players[p]!.newDevCards : this.s.players[p]!.devCards).push(c);
    }
    return this;
  }
  /** Puts the game into `active`'s main phase (dice rolled) or pre-roll. */
  turn(active: PlayerId, rolled = true) {
    this.s.turn = {
      number: Math.max(1, this.s.turn.number),
      active,
      rolled,
      devCardPlayed: false,
      dice: rolled ? [3, 4] : null,
    };
    this.s.phase = rolled ? { kind: 'main' } : { kind: 'preRoll' };
    this.s.tradeOffer = null;
    return this;
  }
  rollTo(total: number) {
    this.s.rng = rngForRoll(total);
    return this;
  }
  mutate(f: (s: GameState) => void) {
    f(this.s);
    return this;
  }
  private recompute() {
    updateLongestRoad(this.s, { events: [], rng: new Rng(this.s.rng) });
    return this;
  }
  build(): GameState {
    return this.s;
  }
}

export function scenario(config: Partial<GameConfig> = {}) {
  return Scenario.classic(config);
}

/** Recursively freezes an object (catches accidental input mutation in strict-mode ES modules). */
export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

/** Hex id on the classic map by coordinates. */
export function hexAt(s: GameState, q: number, r: number): number {
  const i = s.board.map.hexes.findIndex((h) => h.q === q && h.r === r);
  if (i < 0) throw new Error(`no hex ${q},${r}`);
  return i;
}

/** Corner `i` (0..5) of a hex; corner i lies between directions i and i+1 (E, SE, SW, W, NW, NE). */
export function corner(s: GameState, hex: number, i: number): number {
  return s.board.topology.hexVertices[hex]![i]!;
}

/** Side `i` (0..5) of a hex; side i faces direction i and joins corners i-1 and i. */
export function side(s: GameState, hex: number, i: number): number {
  return s.board.topology.hexEdges[hex]![i]!;
}
