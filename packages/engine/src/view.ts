/** viewFor(state, viewer): redacts private information (RULES §13). */
import type { GameEvent } from './events';
import { hiddenPoints, publicPoints } from './rules/common';
import type { Board, Building, GameConfig, GameState, Phase, TradeOffer, TurnState } from './state';
import { totalCards, type DevCard, type HexId, type PlayerId, type ResourceCounts } from './types';

export type Viewer = PlayerId | 'spectator';

export interface PublicPlayer {
  id: PlayerId;
  resourceCount: number;
  devCardCount: number;
  knightsPlayed: number;
  playedDevCards: DevCard[];
  supply: { roads: number; settlements: number; cities: number };
  longestRoad: number;
  publicPoints: number;
  /** Only present for the viewer themself (or for everyone once the game is over). */
  resources?: ResourceCounts;
  devCards?: DevCard[];
  newDevCards?: DevCard[];
  totalPoints?: number;
}

export interface PlayerView {
  viewer: Viewer;
  config: GameConfig;
  board: Board;
  turnOrder: PlayerId[];
  robberHex: HexId | null;
  /** Who last moved the robber (the toll variant pays them). */
  robberOwner: PlayerId | null;
  vertices: (Building | null)[];
  edges: (PlayerId | null)[];
  players: PublicPlayer[];
  bank: ResourceCounts;
  devDeckCount: number;
  phase: Phase;
  turn: TurnState;
  awards: { longestRoad: PlayerId | null; largestArmy: PlayerId | null };
  tradeOffer: TradeOffer | null;
  winner: PlayerId | null;
  /** RULES §11.3: the game ended because nobody could score any more. */
  endReason?: 'stalemate';
  stats: {
    rolls: number[];
    /** rollsBy[player][n]: the same, per player who rolled. */
    rollsBy: number[][];
    /** The last ROLL_HISTORY rolls, oldest first, as [player, total] (D225; missing in older games). */
    recent?: [number, number][];
  };
  actionCount: number;
  /** RULES §3.5: extra points each player needs to win (a seat bid's price); missing = none. */
  handicap?: number[];
}

/**
 * `revealHands` shows every hand (hot-seat with hidden hands off, D9). Deck order and RNG are never included.
 */
export function viewFor(s: GameState, viewer: Viewer, opts: { revealHands?: boolean } = {}): PlayerView {
  const reveal = s.phase.kind === 'gameOver' || !!opts.revealHands;
  return {
    viewer,
    config: s.config,
    board: s.board,
    turnOrder: s.turnOrder.slice(),
    robberHex: s.robberHex,
    robberOwner: s.robberOwner ?? null,
    vertices: s.vertices.slice(),
    edges: s.edges.slice(),
    players: s.players.map((p) => {
      const pub: PublicPlayer = {
        id: p.id,
        resourceCount: totalCards(p.resources),
        devCardCount: p.devCards.length + p.newDevCards.length,
        knightsPlayed: p.knightsPlayed,
        playedDevCards: p.playedDevCards.slice(),
        supply: { ...p.supply },
        longestRoad: p.longestRoad,
        publicPoints: publicPoints(s, p.id),
      };
      if (reveal || viewer === p.id) {
        pub.resources = { ...p.resources };
        pub.devCards = p.devCards.slice();
        pub.newDevCards = p.newDevCards.slice();
        pub.totalPoints = publicPoints(s, p.id) + hiddenPoints(s, p.id);
      }
      return pub;
    }),
    bank: { ...s.bank },
    devDeckCount: s.devDeck.length,
    phase: hideBids(JSON.parse(JSON.stringify(s.phase)) as Phase, viewer),
    turn: { ...s.turn },
    awards: { ...s.awards },
    tradeOffer: s.tradeOffer ? (JSON.parse(JSON.stringify(s.tradeOffer)) as TradeOffer) : null,
    winner: s.winner,
    ...(s.endReason ? { endReason: s.endReason } : {}),
    stats: {
      rolls: s.stats.rolls.slice(),
      rollsBy: s.stats.rollsBy.map((r) => r.slice()),
      recent: (s.stats.recent ?? []).map(([p, t]) => [p, t] as [number, number]),
    },
    actionCount: s.actionCount,
    ...(s.handicap ? { handicap: s.handicap.slice() } : {}),
  };
}

/** RULES §3.5: another player's seat bid shows only that it was made (-1), never how much. */
function hideBids(ph: Phase, viewer: Viewer): Phase {
  if (ph.kind !== 'bidding') return ph;
  for (const k of Object.keys(ph.bids)) if (Number(k) !== viewer) ph.bids[Number(k)] = -1;
  return ph;
}

/** Redacts the private parts of an event for a viewer. */
export function eventFor(e: GameEvent, viewer: Viewer): GameEvent {
  if (e.type === 'CardStolen' && viewer !== e.thief && viewer !== e.victim) return { ...e, resource: null };
  if (e.type === 'DevCardBought' && viewer !== e.player) return { ...e, card: null };
  return e;
}
