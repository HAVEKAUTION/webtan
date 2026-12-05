/**
 * legalActions(state, player): what this player may do right now. Built from the same predicates the handlers
 * use, so the UI's highlights and the engine's verdicts can't disagree. Fast enough to call every frame.
 */
import { canAfford, player, tradeRate } from './rules/common';
import { playError } from './rules/devcards';
import {
  distanceBlockedVertices,
  legalCityVertices,
  legalRoadEdges,
  legalSettlementVertices,
} from './rules/placement';
import { robberHexError } from './rules/robber';
import { hasCards } from './rules/trade';
import type { GameState, Phase } from './state';
import {
  COSTS,
  RESOURCES,
  emptyCounts,
  totalCards,
  type EdgeId,
  type HexId,
  type PlayerId,
  type ResourceCounts,
  type VertexId,
} from './types';
import { hasLegalRoad } from './rules/placement';

export interface LegalSummary {
  player: PlayerId;
  phase: Phase['kind'];
  /** True if this player is expected to act now (see actorsFor). */
  mustAct: boolean;
  canRoll: boolean;
  canEndTurn: boolean;
  /** Fully legal (placement + pieces + affordable/free) targets. */
  settlementVertices: VertexId[];
  /** Empty corners where a settlement is ruled out by the distance rule (§2.1), for the "why not" hint. */
  blockedVertices: VertexId[];
  roadEdges: EdgeId[];
  cityVertices: VertexId[];
  canBuyDevCard: boolean;
  affordable: { road: boolean; settlement: boolean; city: boolean; devCard: boolean };
  /** Best trade rate per resource (4, 3 or 2), whether or not a trade is possible right now. */
  tradeRates: ResourceCounts;
  canTrade: boolean;
  playable: { knight: boolean; roadBuilding: boolean; yearOfPlenty: boolean; monopoly: boolean };
  /** RULES §3.5: this player still has to bid for the first seat (bidding duel). */
  canBid: boolean;
  /** > 0 when this player must discard exactly this many cards. */
  discardCount: number;
  robberHexes: HexId[];
  stealCandidates: PlayerId[];
  canRespondToTrade: boolean;
  /** Players whose counter-offer you (the offerer) can take right now. */
  canAcceptCounterFrom: PlayerId[];
  canConfirmTradeWith: PlayerId[];
  canCancelTrade: boolean;
}

/** Who is expected to act next. Discard: every pending player. Bidding: everyone yet to bid. Open offer: the recipients and the active player. */
export function actorsFor(s: GameState): PlayerId[] {
  const ph = s.phase;
  if (ph.kind === 'gameOver') return [];
  if (ph.kind === 'bidding') return s.players.map((x) => x.id).filter((p) => ph.bids[p] === undefined);
  if (ph.kind === 'discard')
    return Object.keys(ph.pending)
      .map(Number)
      .sort((a, b) => a - b);
  if (ph.kind === 'main' && s.tradeOffer) {
    const waiting = s.tradeOffer.to.filter((p) => s.tradeOffer!.responses[p] === 'pending');
    return [s.turn.active, ...waiting];
  }
  return [s.turn.active];
}

export function legalActions(s: GameState, p: PlayerId): LegalSummary {
  const ph = s.phase;
  const active = s.turn.active === p;
  const pl = player(s, p);
  const main = active && ph.kind === 'main';
  // RULES §4.4 (D267): building between turns: build and buy only, no trades or cards
  const special = active && ph.kind === 'specialBuild';
  const building = main || special;

  const affordable = {
    road: canAfford(s, p, COSTS.road) && pl.supply.roads > 0,
    settlement: canAfford(s, p, COSTS.settlement) && pl.supply.settlements > 0,
    city: canAfford(s, p, COSTS.city) && pl.supply.cities > 0,
    devCard: canAfford(s, p, COSTS.devCard) && s.devDeck.length > 0,
  };

  let settlementVertices: VertexId[] = [];
  let blockedVertices: VertexId[] = [];
  let roadEdges: EdgeId[] = [];
  let cityVertices: VertexId[] = [];
  if (active && ph.kind === 'setup') {
    if (ph.step === 'settlement') {
      settlementVertices = legalSettlementVertices(s, p, true);
      blockedVertices = distanceBlockedVertices(s, p, true);
    } else roadEdges = legalRoadEdges(s, p, ph.lastSettlement);
  } else if (active && ph.kind === 'roadBuilding') {
    if (pl.supply.roads > 0) roadEdges = legalRoadEdges(s, p);
  } else if (building) {
    if (affordable.settlement) {
      settlementVertices = legalSettlementVertices(s, p, false);
      blockedVertices = distanceBlockedVertices(s, p, false);
    }
    if (affordable.road) roadEdges = legalRoadEdges(s, p);
    if (affordable.city) cityVertices = legalCityVertices(s, p);
  }

  const tradeRates = emptyCounts();
  for (const r of RESOURCES) tradeRates[r] = tradeRate(s, p, r);
  const canTrade = main && RESOURCES.some((r) => pl.resources[r] >= tradeRates[r]);

  const bankTotal = totalCards(s.bank);
  const playable = {
    knight: !playError(s, p, 'knight'),
    roadBuilding: !playError(s, p, 'roadBuilding') && pl.supply.roads > 0 && hasLegalRoad(s, p),
    yearOfPlenty: !playError(s, p, 'yearOfPlenty') && bankTotal > 0,
    monopoly: !playError(s, p, 'monopoly'),
  };

  const robberHexes: HexId[] = [];
  if (active && ph.kind === 'moveRobber') {
    for (let h = 0; h < s.board.hexes.length; h++) if (!robberHexError(s, h, p)) robberHexes.push(h);
  }

  const offer = s.tradeOffer;
  const canRespondToTrade =
    ph.kind === 'main' && !!offer && offer.to.includes(p) && offer.responses[p] === 'pending';
  const canAcceptCounterFrom =
    main && offer?.counters
      ? offer.to.filter((q) => {
          const c = offer.counters![q];
          return (
            offer.responses[q] === 'countered' &&
            !!c &&
            hasCards(pl.resources, c.get) &&
            hasCards(player(s, q).resources, c.give)
          );
        })
      : [];
  const canConfirmTradeWith =
    main && offer
      ? offer.to.filter(
          (q) =>
            offer.responses[q] === 'accepted' &&
            hasCards(pl.resources, offer.give) &&
            hasCards(player(s, q).resources, offer.get),
        )
      : [];

  return {
    player: p,
    phase: ph.kind,
    mustAct: actorsFor(s).includes(p),
    canRoll: active && ph.kind === 'preRoll',
    canEndTurn: main || special,
    settlementVertices,
    blockedVertices,
    roadEdges,
    cityVertices,
    canBuyDevCard: building && affordable.devCard,
    affordable,
    tradeRates,
    canTrade,
    playable,
    canBid: ph.kind === 'bidding' && ph.bids[p] === undefined,
    discardCount: ph.kind === 'discard' ? (ph.pending[p] ?? 0) : 0,
    robberHexes,
    stealCandidates: active && ph.kind === 'steal' ? ph.candidates.slice() : [],
    canRespondToTrade,
    canAcceptCounterFrom,
    canConfirmTradeWith,
    canCancelTrade: main && !!offer,
  };
}
