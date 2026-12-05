/** Setup placement (RULES §3) and building (RULES §2, §8). */
import { ruleError } from '../errors';
import type { GameState } from '../state';
import { COSTS, TERRAIN_RESOURCE, emptyCounts, type PlayerId } from '../types';
import { updateLongestRoad } from './awards';
import {
  canAfford,
  canBuildNow,
  cancelOffer,
  giveFromBank,
  pay,
  player,
  requireActive,
  resumePhase,
  wrongPhase,
  type Ctx,
  type Handler,
} from './common';
import { cityError, hasLegalRoad, roadError, settlementError } from './placement';

/** RULES §3.2: advance the snake order after a setup road. */
function advanceSetup(s: GameState, ctx: Ctx): void {
  if (s.phase.kind !== 'setup') return;
  const n = s.turnOrder.length;
  const pos = s.turnOrder.indexOf(s.turn.active);
  if (s.phase.round === 1) {
    if (pos < n - 1) s.turn.active = s.turnOrder[pos + 1]!;
    s.phase = { kind: 'setup', round: pos < n - 1 ? 1 : 2, step: 'settlement' };
    return;
  }
  if (pos > 0) {
    s.turn.active = s.turnOrder[pos - 1]!;
    s.phase = { kind: 'setup', round: 2, step: 'settlement' };
    return;
  }
  // Setup complete: first normal turn for seat 0.
  s.phase = { kind: 'preRoll' };
  s.turn = { number: 1, active: s.turnOrder[0]!, rolled: false, devCardPlayed: false, dice: null };
  ctx.events.push({ type: 'TurnStarted', player: s.turn.active, turn: 1 });
}

/** RULES §3.3: one resource per adjacent producing hex, bank limits apply. */
function grantStartingResources(s: GameState, ctx: Ctx, p: PlayerId, v: number): void {
  const want = emptyCounts();
  for (const h of s.board.topology.vertexHexes[v]!) {
    const res = TERRAIN_RESOURCE[s.board.hexes[h]!.terrain];
    if (res) want[res] += 1;
  }
  const got = giveFromBank(s, p, want);
  ctx.events.push({ type: 'SetupResources', player: p, resources: got });
}

function placeSettlement(s: GameState, p: PlayerId, v: number): void {
  s.vertices[v] = { owner: p, kind: 'settlement' };
  player(s, p).supply.settlements -= 1;
}

function placeRoad(s: GameState, p: PlayerId, e: number): void {
  s.edges[e] = p;
  player(s, p).supply.roads -= 1;
}

export const buildSettlement: Handler<'buildSettlement'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  const ph = s.phase;
  const pl = player(s, a.player);

  if (ph.kind === 'setup') {
    if (ph.step !== 'settlement') return ruleError('WRONG_PHASE', 'Place your setup road first.');
    const err = settlementError(s, a.player, a.vertex, true);
    if (err) return err;
    placeSettlement(s, a.player, a.vertex);
    ctx.events.push({ type: 'SettlementBuilt', player: a.player, vertex: a.vertex, free: true });
    // RULES §3.3: the second settlement pays; with the 'both' variant (D220) the first one does too
    if (ph.round === 2 || s.config.startingResources === 'both')
      grantStartingResources(s, ctx, a.player, a.vertex);
    s.phase = { kind: 'setup', round: ph.round, step: 'road', lastSettlement: a.vertex };
    updateLongestRoad(s, ctx);
    return;
  }

  if (!canBuildNow(s)) return wrongPhase(s, 'build a settlement');
  if (pl.supply.settlements <= 0) return ruleError('NO_PIECES', 'You have no settlements left.');
  if (!canAfford(s, a.player, COSTS.settlement)) {
    return ruleError('CANT_AFFORD', 'A settlement costs 1 Brick, 1 Lumber, 1 Wool and 1 Grain.');
  }
  const err = settlementError(s, a.player, a.vertex, false);
  if (err) return err;
  pay(s, a.player, COSTS.settlement);
  placeSettlement(s, a.player, a.vertex);
  cancelOffer(s, ctx, 'built');
  ctx.events.push({ type: 'SettlementBuilt', player: a.player, vertex: a.vertex, free: false });
  updateLongestRoad(s, ctx);
};

export const buildRoad: Handler<'buildRoad'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  const ph = s.phase;
  const pl = player(s, a.player);

  if (ph.kind === 'setup') {
    if (ph.step !== 'road') return ruleError('WRONG_PHASE', 'Place your setup settlement first.');
    const err = roadError(s, a.player, a.edge, ph.lastSettlement);
    if (err) return err;
    placeRoad(s, a.player, a.edge);
    ctx.events.push({ type: 'RoadBuilt', player: a.player, edge: a.edge, free: true });
    updateLongestRoad(s, ctx);
    advanceSetup(s, ctx);
    return;
  }

  if (ph.kind === 'roadBuilding') {
    // RULES §9.3: free roads, normal placement rules.
    if (pl.supply.roads <= 0) return ruleError('NO_PIECES', 'You have no roads left.');
    const err = roadError(s, a.player, a.edge);
    if (err) return err;
    placeRoad(s, a.player, a.edge);
    ctx.events.push({ type: 'RoadBuilt', player: a.player, edge: a.edge, free: true });
    updateLongestRoad(s, ctx);
    const remaining = ph.remaining - 1;
    const canContinue = remaining > 0 && pl.supply.roads > 0 && hasLegalRoad(s, a.player);
    s.phase = canContinue ? { kind: 'roadBuilding', remaining } : resumePhase(s);
    return;
  }

  if (!canBuildNow(s)) return wrongPhase(s, 'build a road');
  if (pl.supply.roads <= 0) return ruleError('NO_PIECES', 'You have no roads left.');
  if (!canAfford(s, a.player, COSTS.road))
    return ruleError('CANT_AFFORD', 'A road costs 1 Brick and 1 Lumber.');
  const err = roadError(s, a.player, a.edge);
  if (err) return err;
  pay(s, a.player, COSTS.road);
  placeRoad(s, a.player, a.edge);
  cancelOffer(s, ctx, 'built');
  ctx.events.push({ type: 'RoadBuilt', player: a.player, edge: a.edge, free: false });
  updateLongestRoad(s, ctx);
};

export const buildCity: Handler<'buildCity'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (!canBuildNow(s)) return wrongPhase(s, 'build a city');
  const pl = player(s, a.player);
  if (pl.supply.cities <= 0) return ruleError('NO_PIECES', 'You have no cities left.');
  if (!canAfford(s, a.player, COSTS.city)) return ruleError('CANT_AFFORD', 'A city costs 3 Ore and 2 Grain.');
  const err = cityError(s, a.player, a.vertex);
  if (err) return err;
  pay(s, a.player, COSTS.city);
  s.vertices[a.vertex] = { owner: a.player, kind: 'city' };
  pl.supply.cities -= 1;
  pl.supply.settlements += 1; // RULES §1.6: the settlement returns to supply
  cancelOffer(s, ctx, 'built');
  ctx.events.push({ type: 'CityBuilt', player: a.player, vertex: a.vertex });
};

/** RULES §8.2 */
export const buyDevCard: Handler<'buyDevCard'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (!canBuildNow(s)) return wrongPhase(s, 'buy a development card');
  if (s.devDeck.length === 0) return ruleError('DECK_EMPTY', 'No development cards are left.');
  if (!canAfford(s, a.player, COSTS.devCard)) {
    return ruleError('CANT_AFFORD', 'A development card costs 1 Ore, 1 Wool and 1 Grain.');
  }
  pay(s, a.player, COSTS.devCard);
  const card = s.devDeck.pop()!;
  // §4.4: a card bought outside your own turn is playable from your next turn (it never was "this turn")
  if (s.phase.kind === 'specialBuild') player(s, a.player).devCards.push(card);
  else player(s, a.player).newDevCards.push(card);
  cancelOffer(s, ctx, 'built');
  ctx.events.push({ type: 'DevCardBought', player: a.player, card });
};
