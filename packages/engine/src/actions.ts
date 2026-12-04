/**
 * Action union. Every action names the acting `player`. Actions with random outcomes (roll, steal, buy dev
 * card) never carry the outcome: the engine draws it from the RNG in state (ARCHITECTURE.md).
 */
import type { EdgeId, HexId, PlayerId, Resource, ResourceCounts, VertexId } from './types';

export type Action =
  | { type: 'buildSettlement'; player: PlayerId; vertex: VertexId }
  | { type: 'buildRoad'; player: PlayerId; edge: EdgeId }
  | { type: 'buildCity'; player: PlayerId; vertex: VertexId }
  | { type: 'buyDevCard'; player: PlayerId }
  | { type: 'rollDice'; player: PlayerId }
  | { type: 'endTurn'; player: PlayerId }
  | { type: 'discard'; player: PlayerId; resources: ResourceCounts }
  | { type: 'moveRobber'; player: PlayerId; hex: HexId }
  | { type: 'steal'; player: PlayerId; victim: PlayerId }
  /** Owner variant (RULES §12): the engine picks the robber's hex and the victim, both at random. */
  | { type: 'randomRobber'; player: PlayerId }
  /** Owner variant: in the steal step, let the engine pick the victim at random (RULES §6.3). */
  | { type: 'stealRandom'; player: PlayerId }
  | { type: 'bankTrade'; player: PlayerId; give: Resource; get: Resource }
  | { type: 'playKnight'; player: PlayerId }
  | { type: 'playRoadBuilding'; player: PlayerId }
  | { type: 'playYearOfPlenty'; player: PlayerId; resources: Resource[] }
  | { type: 'playMonopoly'; player: PlayerId; resource: Resource }
  /** `getAny`: "N cards of anything" (RULES §7.3): `get` is empty and each addressee answers with a counter. */
  | {
      type: 'proposeTrade';
      player: PlayerId;
      give: ResourceCounts;
      get: ResourceCounts;
      to: PlayerId[];
      getAny?: number;
    }
  | { type: 'respondTrade'; player: PlayerId; accept: boolean }
  | { type: 'confirmTrade'; player: PlayerId; with: PlayerId }
  /** Answer an offer with your own terms (what you give / what you get). */
  | { type: 'counterTrade'; player: PlayerId; give: ResourceCounts; get: ResourceCounts }
  /** The offerer takes a counter-offer as it stands. */
  | { type: 'acceptCounter'; player: PlayerId; with: PlayerId }
  | { type: 'cancelTrade'; player: PlayerId }
  /** RULES §3.5 (D221): a secret bid of extra points to win, for the first seat. */
  | { type: 'bidSeat'; player: PlayerId; points: number };

export type ActionType = Action['type'];
export type ActionOf<T extends ActionType> = Extract<Action, { type: T }>;

export const ACTION_TYPES: readonly ActionType[] = [
  'buildSettlement',
  'buildRoad',
  'buildCity',
  'buyDevCard',
  'rollDice',
  'endTurn',
  'discard',
  'moveRobber',
  'steal',
  'randomRobber',
  'stealRandom',
  'bankTrade',
  'playKnight',
  'playRoadBuilding',
  'playYearOfPlenty',
  'playMonopoly',
  'proposeTrade',
  'respondTrade',
  'confirmTrade',
  'counterTrade',
  'acceptCounter',
  'cancelTrade',
  'bidSeat',
];
