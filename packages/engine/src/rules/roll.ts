/** Rolling, production and ending the turn (RULES §4, §5, §6.1 trigger). */
import { ruleError } from '../errors';
import type { GameState } from '../state';
import { COSTS, RESOURCES, emptyCounts, totalCards, type PlayerId, type ResourceCounts } from '../types';
import { legalCityVertices, legalRoadEdges, legalSettlementVertices } from './placement';

/** How many recent rolls the state keeps in order (the roll history strip, D225). */
export const ROLL_HISTORY = 20;
import {
  canAfford,
  cancelOffer,
  hasSpecialBuild,
  nextSeat,
  player,
  requireActive,
  wrongPhase,
  type Ctx,
  type Handler,
} from './common';

/** RULES §5.1–5.3. */
export function produce(s: GameState, ctx: Ctx, total: number): void {
  const owed: ResourceCounts[] = s.players.map(() => emptyCounts());
  const topo = s.board.topology;
  // RULES §5.4 variant (D220): a 2 or a 12 pays both the 2 and the 12 tiles
  const extremes = s.config.pairedExtremes && (total === 2 || total === 12);
  s.board.hexes.forEach((hex, h) => {
    const pays = hex.number === total || (extremes && (hex.number === 2 || hex.number === 12));
    if (!pays || !hex.resource) return;
    if (s.robberHex === h) {
      // §6.7 robber's toll: the robber's owner collects 1 of the tile's resource (paid like production, §5.3).
      const toll = s.config.robberToll ? (s.robberOwner ?? null) : null;
      if (toll !== null) owed[toll]![hex.resource] += 1;
      ctx.events.push(
        toll === null
          ? { type: 'ProductionBlocked', hex: h }
          : { type: 'ProductionBlocked', hex: h, tollTo: toll },
      );
      return;
    }
    for (const v of topo.hexVertices[h]!) {
      const b = s.vertices[v];
      if (b) owed[b.owner]![hex.resource] += b.kind === 'city' ? 2 : 1;
    }
  });

  const paid: ResourceCounts[] = s.players.map(() => emptyCounts());
  for (const r of RESOURCES) {
    const totalOwed = owed.reduce((sum, o) => sum + o[r], 0);
    if (totalOwed === 0) continue;
    if (totalOwed <= s.bank[r]) {
      owed.forEach((o, p) => (paid[p]![r] = o[r]));
      continue;
    }
    // Bank shortage (§5.3).
    const owedPlayers = owed.flatMap((o, p) => (o[r] > 0 ? [p] : []));
    let given = 0;
    if (owedPlayers.length === 1) {
      given = s.bank[r];
      paid[owedPlayers[0]!]![r] = given;
    }
    ctx.events.push({ type: 'ProductionShortage', resource: r, owed: totalOwed, paid: given });
  }

  paid.forEach((got, p) => {
    if (totalCards(got) === 0) return;
    const pl = player(s, p);
    for (const r of RESOURCES) {
      pl.resources[r] += got[r];
      s.bank[r] -= got[r];
    }
    ctx.events.push({ type: 'ResourcesProduced', player: p, resources: got });
  });
}

/** RULES §6.1: who must discard, and how many. */
export function discardsFor(s: GameState): Partial<Record<PlayerId, number>> {
  const pending: Partial<Record<PlayerId, number>> = {};
  for (const pl of s.players) {
    const n = totalCards(pl.resources);
    if (n > s.config.discardLimit) pending[pl.id] = Math.floor(n / 2);
  }
  return pending;
}

/** RULES §4.3 balanced dice: all 36 pairs in a deck, drawn without replacement, reshuffled at 12 left. */
export const DICE_RESHUFFLE_AT = 12;
function drawBalanced(s: GameState, ctx: Ctx): [number, number] {
  if (!s.diceDeck || s.diceDeck.length <= DICE_RESHUFFLE_AT)
    s.diceDeck = Array.from({ length: 36 }, (_, i) => i);
  const code = s.diceDeck.splice(ctx.rng.int(s.diceDeck.length), 1)[0]!;
  return [Math.floor(code / 6) + 1, (code % 6) + 1];
}

export const rollDice: Handler<'rollDice'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  if (s.phase.kind !== 'preRoll') {
    if (s.turn.rolled) return ruleError('WRONG_PHASE', 'You already rolled this turn.');
    return wrongPhase(s, 'roll');
  }
  const dice =
    s.config.dice === 'balanced'
      ? drawBalanced(s, ctx)
      : ([ctx.rng.die(), ctx.rng.die()] as [number, number]);
  const total = dice[0] + dice[1];
  s.turn.rolled = true;
  s.turn.dice = dice;
  s.stats.rolls[total] = (s.stats.rolls[total] ?? 0) + 1;
  const mine = s.stats.rollsBy[a.player]!;
  mine[total] = (mine[total] ?? 0) + 1;
  s.stats.recent = [...(s.stats.recent ?? []), [a.player, total] as [number, number]].slice(-ROLL_HISTORY);
  ctx.events.push({ type: 'DiceRolled', player: a.player, dice, total });

  if (total !== 7) {
    produce(s, ctx, total);
    s.phase = { kind: 'main' };
    return;
  }
  const pending = discardsFor(s);
  if (Object.keys(pending).length > 0) {
    s.phase = { kind: 'discard', pending };
    ctx.events.push({ type: 'DiscardRequired', pending: { ...pending } });
  } else {
    s.phase = { kind: 'moveRobber', source: 'seven' };
  }
};

function startTurn(s: GameState, ctx: Ctx, next: PlayerId): void {
  s.turn = { number: s.turn.number + 1, active: next, rolled: false, devCardPlayed: false, dice: null };
  s.phase = { kind: 'preRoll' };
  ctx.events.push({ type: 'TurnStarted', player: next, turn: s.turn.number });
}

/**
 * RULES §4.1 step 4 and §4.2. With the special building phase (§4.4, D267) ending the turn hands the board to the
 * next seat to build; each builder's endTurn ("Done") passes it on, and the last one starts the next turn.
 */
export const endTurn: Handler<'endTurn'> = (s, a, ctx) => {
  const notActive = requireActive(s, a.player);
  if (notActive) return notActive;
  const ph = s.phase;
  if (ph.kind === 'specialBuild') {
    ctx.events.push({ type: 'SpecialBuildDone', player: a.player });
    return handOn(s, ctx, ph.ender, a.player);
  }
  if (ph.kind !== 'main') return wrongPhase(s, 'end your turn');
  const pl = player(s, a.player);
  pl.devCards.push(...pl.newDevCards);
  pl.newDevCards = [];
  cancelOffer(s, ctx, 'turnEnded');
  ctx.events.push({ type: 'TurnEnded', player: a.player });

  if (!hasSpecialBuild(s)) return startTurn(s, ctx, nextSeat(s, a.player));
  s.phase = { kind: 'specialBuild', ender: a.player };
  handOn(s, ctx, a.player, a.player);
};

/** §4.4: something this player could build or buy right now (pieces, cards to pay and a legal spot). */
function canBuildAnything(s: GameState, p: PlayerId): boolean {
  const pl = player(s, p);
  if (pl.supply.roads > 0 && canAfford(s, p, COSTS.road) && legalRoadEdges(s, p).length > 0) return true;
  if (
    pl.supply.settlements > 0 &&
    canAfford(s, p, COSTS.settlement) &&
    legalSettlementVertices(s, p, false).length
  )
    return true;
  if (pl.supply.cities > 0 && canAfford(s, p, COSTS.city) && legalCityVertices(s, p).length) return true;
  return s.devDeck.length > 0 && canAfford(s, p, COSTS.devCard);
}

/**
 * §4.4: the next builder after `from`, skipping anyone who could not build or buy anything (they would only press
 * Done); after the last seat before the ender, the next turn starts.
 */
function handOn(s: GameState, ctx: Ctx, ender: PlayerId, from: PlayerId): void {
  for (let p = nextSeat(s, from); p !== ender; p = nextSeat(s, p)) {
    if (!canBuildAnything(s, p)) continue;
    s.turn.active = p;
    ctx.events.push({ type: 'SpecialBuildStarted', player: p });
    return;
  }
  startTurn(s, ctx, nextSeat(s, ender));
}
