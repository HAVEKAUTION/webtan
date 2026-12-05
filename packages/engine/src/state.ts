/** Game state types (ARCHITECTURE.md "State sketch"). Everything here is plain JSON-serialisable data. */
import type { Topology } from './geometry/topology';
import type { NumberPlacement, ResolvedMapDef } from './maps/types';
import type { RngState } from './rng';
import type {
  DevCard,
  EdgeId,
  HexId,
  PlayerId,
  PortType,
  Resource,
  ResourceCounts,
  Terrain,
  VertexId,
} from './types';

/** RULES §12 variant switches. */
export interface GameConfig {
  playerCount: number;
  victoryPoints: number;
  discardLimit: number;
  /** RULES §3.1: shuffle seat order with the game RNG. */
  randomSeatOrder: boolean;
  /** Reserved (later). Must be false for now. */
  friendlyRobber: boolean;
  /** RULES §4.3: 'balanced' draws rolls from a deck of the 36 dice pairs (variant). */
  dice: 'random' | 'balanced';
  /** Recorded for reference; the map in the log is already resolved. */
  numberPlacement: NumberPlacement;
  /** Variant (owner request): 'random' = the engine picks the robbery victim at random. */
  robberSteal: 'choose' | 'random';
  /** House-rule variant (owner, RULES §6.7): whoever last moved the robber collects its tile's resource. */
  robberToll: boolean;
  /** Variant (RULES §5.4, D220): a roll of 2 or 12 makes both the 2 and the 12 tiles produce. */
  pairedExtremes: boolean;
  /** Variant (RULES §3.3, D220): starting resources from the second settlement only, or from both. */
  startingResources: 'second' | 'both';
  /** Variant (RULES §1.5, D220): your own development deck (cards of each kind); null = the standard deck. */
  devCardMix: Record<DevCard, number> | null;
  /** Variant (RULES §3.5, D221): the duel's players bid points for the first seat. Two players only. */
  seatBidding: boolean;
  /**
   * RULES §4.4 (D267): 5-6 players, the special building phase. After each turn the other players, in seat order,
   * may build and buy development cards (no trading, no cards played). Missing in older logs = off.
   */
  specialBuild?: boolean;
}

export const DEFAULT_CONFIG: GameConfig = {
  playerCount: 4,
  victoryPoints: 10,
  discardLimit: 7,
  randomSeatOrder: true,
  friendlyRobber: false,
  dice: 'random',
  numberPlacement: 'randomConstrained',
  robberSteal: 'choose',
  robberToll: false,
  pairedExtremes: false,
  startingResources: 'second',
  devCardMix: null,
  seatBidding: false,
};

export interface HexState {
  terrain: Terrain;
  number: number | null;
  resource: Resource | null;
}

export interface Port {
  edge: EdgeId;
  type: PortType;
  vertices: readonly [VertexId, VertexId];
}

/** Static per game, never copied: shared by reference between states. */
export interface Board {
  map: ResolvedMapDef;
  topology: Topology;
  hexes: readonly HexState[];
  ports: readonly Port[];
  vertexPort: readonly (PortType | null)[];
}

export interface Building {
  owner: PlayerId;
  kind: 'settlement' | 'city';
}

export interface PlayerState {
  id: PlayerId;
  resources: ResourceCounts;
  /** Playable this turn (bought on an earlier turn). Includes Victory Point cards. */
  devCards: DevCard[];
  /** Bought this turn: not playable until next turn (RULES §9.1). Moved to devCards at end of turn. */
  newDevCards: DevCard[];
  /** Played face-up (Knights count toward Largest Army). */
  playedDevCards: DevCard[];
  knightsPlayed: number;
  supply: { roads: number; settlements: number; cities: number };
  /** Cached longest-road length (RULES §10.1), recomputed after every road/settlement. */
  longestRoad: number;
}

export interface TradeOffer {
  from: PlayerId;
  give: ResourceCounts;
  get: ResourceCounts;
  to: PlayerId[];
  /** "N cards of anything" (RULES §7.3): addressees answer with a counter-offer naming what they give. */
  getAny?: number;
  responses: Partial<Record<PlayerId, 'pending' | 'accepted' | 'declined' | 'countered'>>;
  /** Counter-offers (RULES §7.3), in the counter-offerer's terms: what *they* give and get. */
  counters?: Partial<Record<PlayerId, { give: ResourceCounts; get: ResourceCounts }>>;
}

export type Phase =
  /**
   * RULES §3.5 (D221): before setup in a bidding duel, each player's secret bid. In a view, another player's bid
   * reads -1 (placed, amount hidden) until both are in.
   */
  | { kind: 'bidding'; bids: Partial<Record<PlayerId, number>> }
  | { kind: 'setup'; round: 1 | 2; step: 'settlement' | 'road'; lastSettlement?: VertexId }
  | { kind: 'preRoll' }
  | { kind: 'discard'; pending: Partial<Record<PlayerId, number>> }
  | { kind: 'moveRobber'; source: 'seven' | 'knight' }
  /** source: what moved the robber; after a Knight the victim is always chosen (RULES §6.5). */
  | { kind: 'steal'; candidates: PlayerId[]; source?: 'seven' | 'knight' }
  | { kind: 'main' }
  | { kind: 'roadBuilding'; remaining: number }
  /**
   * RULES §4.4 (D267): after `ender`'s turn, `turn.active` is the player now building (one at a time, in seat
   * order). `turn.number` stays the ender's until the next turn starts.
   */
  | { kind: 'specialBuild'; ender: PlayerId }
  | { kind: 'gameOver' };

export interface TurnState {
  /** 0 during setup; 1 for the first normal turn. */
  number: number;
  active: PlayerId;
  rolled: boolean;
  devCardPlayed: boolean;
  dice: [number, number] | null;
}

export interface GameState {
  engineVersion: string;
  config: GameConfig;
  board: Board;
  /** Turn order: player ids by seat. turnOrder[0] starts (RULES §3.1). */
  turnOrder: PlayerId[];
  robberHex: HexId | null;
  /** Who last moved the robber (null until someone does); used by the robber's toll (§6.7). */
  robberOwner?: PlayerId | null;
  vertices: (Building | null)[];
  edges: (PlayerId | null)[];
  players: PlayerState[];
  bank: ResourceCounts;
  /** Top of the deck is the last element. Order hidden from views. */
  devDeck: DevCard[];
  /** Balanced dice (§4.3): the dice pairs still in the deck, coded (d1 - 1) * 6 + (d2 - 1). Hidden like the dev deck. */
  diceDeck?: number[];
  phase: Phase;
  turn: TurnState;
  awards: { longestRoad: PlayerId | null; largestArmy: PlayerId | null };
  tradeOffer: TradeOffer | null;
  rng: RngState;
  winner: PlayerId | null;
  /** Dice statistics: rolls[n] = how many times n was rolled (index 2..12). */
  stats: {
    rolls: number[];
    /** rollsBy[player][n]: the same, per player who rolled. */
    rollsBy: number[][];
    /** The last ROLL_HISTORY rolls, oldest first, as [player, total] (D225; missing in older games). */
    recent?: [number, number][];
  };
  /** Number of actions applied so far (== log length). */
  actionCount: number;
  /**
   * RULES §11.3 stalemate (D167): since which turn nobody's points have changed, everyone's points, and the turn
   * each reached them (the tie-break). Missing in games from before the rule; filled in at the next turn's end.
   */
  stall?: { since: number; points: number[]; reached: number[] };
  /** RULES §3.5 (D221): extra points each player needs to win (the seat bid's price); missing = none. */
  handicap?: number[];
  /** How the game ended, when not by reaching the target (D167). */
  endReason?: 'stalemate';
}
