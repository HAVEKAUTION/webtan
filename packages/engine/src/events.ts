/**
 * Events describe what happened; the renderer animates from them and the HUD log prints them.
 * Fields marked "private" are redacted by `eventFor(event, viewer)` in view.ts.
 */
import type { DevCard, EdgeId, HexId, PlayerId, Resource, ResourceCounts, VertexId } from './types';

export type GameEvent =
  | { type: 'TurnStarted'; player: PlayerId; turn: number }
  | { type: 'SettlementBuilt'; player: PlayerId; vertex: VertexId; free: boolean }
  | { type: 'RoadBuilt'; player: PlayerId; edge: EdgeId; free: boolean }
  | { type: 'CityBuilt'; player: PlayerId; vertex: VertexId }
  | { type: 'SetupResources'; player: PlayerId; resources: ResourceCounts }
  | { type: 'DiceRolled'; player: PlayerId; dice: [number, number]; total: number }
  | { type: 'ResourcesProduced'; player: PlayerId; resources: ResourceCounts }
  | { type: 'ProductionShortage'; resource: Resource; owed: number; paid: number }
  /** `tollTo`: the robber's toll variant (§6.7) pays this player the tile's resource instead. */
  | { type: 'ProductionBlocked'; hex: HexId; tollTo?: PlayerId }
  | { type: 'DiscardRequired'; pending: Partial<Record<PlayerId, number>> }
  | { type: 'Discarded'; player: PlayerId; resources: ResourceCounts }
  | { type: 'RobberMoved'; player: PlayerId; hex: HexId }
  | { type: 'NoStealPossible'; player: PlayerId }
  /** `resource` is private to thief and victim. */
  | { type: 'CardStolen'; thief: PlayerId; victim: PlayerId; resource: Resource | null; random: boolean }
  /** `card` is private to the buyer. */
  | { type: 'DevCardBought'; player: PlayerId; card: DevCard | null }
  | { type: 'DevCardPlayed'; player: PlayerId; card: DevCard }
  | { type: 'YearOfPlentyTaken'; player: PlayerId; resources: ResourceCounts }
  | { type: 'MonopolyTaken'; player: PlayerId; resource: Resource; total: number }
  | { type: 'BankTraded'; player: PlayerId; give: Resource; giveCount: number; get: Resource }
  | {
      type: 'TradeProposed';
      player: PlayerId;
      give: ResourceCounts;
      get: ResourceCounts;
      to: PlayerId[];
      getAny?: number;
    }
  | { type: 'TradeResponded'; player: PlayerId; accept: boolean }
  | { type: 'TradeCountered'; player: PlayerId; give: ResourceCounts; get: ResourceCounts }
  | { type: 'TradeCompleted'; from: PlayerId; with: PlayerId; give: ResourceCounts; get: ResourceCounts }
  | { type: 'TradeCancelled'; reason: 'cancelled' | 'replaced' | 'built' | 'cardPlayed' | 'turnEnded' }
  | {
      type: 'AwardChanged';
      award: 'longestRoad' | 'largestArmy';
      from: PlayerId | null;
      to: PlayerId | null;
      value: number;
    }
  | { type: 'TurnEnded'; player: PlayerId }
  /** RULES §4.4 (D267): this player may now build between turns; then their Done. */
  | { type: 'SpecialBuildStarted'; player: PlayerId }
  | { type: 'SpecialBuildDone'; player: PlayerId }
  /** RULES §3.5: a bid is in (its amount stays secret until both are). */
  | { type: 'SeatBidPlaced'; player: PlayerId }
  /** Both bids, the first seat, and whether a tie was settled at random. */
  | { type: 'SeatBidsRevealed'; bids: number[]; first: PlayerId; tie: boolean }
  | {
      type: 'GameWon';
      player: PlayerId;
      points: number;
      /** RULES §11.3: nobody could score any more. */ stalemate?: true;
    };

export type GameEventType = GameEvent['type'];
