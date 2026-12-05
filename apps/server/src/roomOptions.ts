/**
 * A table's options, checked and turned into the engine's game settings (split out of room.ts, D270). Pure: no
 * table state, so the checks can be read and tested on their own.
 */
import { DEFAULT_CONFIG, decodeMap, isBiomeId, isBotLevel, isMapKind, placementFor } from '@webtan/engine';
import { isTurnSeconds, validDeck, type RoomOptions } from '@webtan/protocol';

/** What is wrong with these options (host-chosen, untrusted), or null when every value is one we know. */
export function optionsProblem(next: RoomOptions): string | null {
  if (![2, 3, 4, 5, 6].includes(next.playerCount)) return 'Player count must be 2 to 6.';
  if (next.discardLimit !== 7 && next.discardLimit !== 9) return 'Unknown discard option.';
  if (!['auto', 'standard', 'large'].includes(next.islandSize)) return 'Unknown island size.';
  if (!Number.isInteger(next.victoryPoints) || next.victoryPoints < 3 || next.victoryPoints > 20) {
    return 'Points to win must be between 3 and 20.';
  }
  if (!isMapKind(next.mapKind)) return 'Unknown map.';
  if (!isBiomeId(next.biome)) return 'Unknown biome.';
  next.mapCode = next.mapCode ?? '';
  if (typeof next.mapCode !== 'string' || next.mapCode.length > 200) return 'Bad board code.';
  if (next.mapCode && !decodeMap(next.mapCode)) return 'That board code is not a board.';
  if (next.robberSteal !== 'choose' && next.robberSteal !== 'random') return 'Unknown robber option.';
  if (typeof next.robberToll !== 'boolean') return 'Unknown robber option.';
  if (typeof next.friendlyRobber !== 'boolean') return 'Unknown robber option.';
  if (next.dice !== 'random' && next.dice !== 'balanced') return 'Unknown dice option.';
  if (typeof next.pairedExtremes !== 'boolean') return 'Unknown 2 and 12 option.';
  if (next.startingResources !== 'second' && next.startingResources !== 'both')
    return 'Unknown starting resources option.';
  if (typeof next.seatBidding !== 'boolean') return 'Unknown seat bidding option.';
  if (next.devCardMix !== null && !validDeck(next.devCardMix))
    return 'A deck holds 0 to 25 of each card and at most 50 cards.';
  if (!Number.isFinite(next.botDelayMs)) return 'Bad bot speed.';
  if (!isBotLevel(next.botLevel)) return 'Bad bot difficulty.';
  if (!isTurnSeconds(next.turnSeconds)) return 'Bad turn timer.';
  if (typeof next.cardTracker !== 'boolean' || typeof next.showBank !== 'boolean')
    return 'Unknown table info option.';
  if (typeof next.ranked !== 'boolean') return 'Unknown ranked option.';
  if (typeof next.listed !== 'boolean') return 'Unknown table option.';
  return null;
}

/** The engine's settings for a game at a table with these options. */
export function gameConfigFor(o: RoomOptions) {
  const config = {
    ...DEFAULT_CONFIG,
    playerCount: o.playerCount,
    victoryPoints: o.victoryPoints,
    discardLimit: o.discardLimit,
    robberSteal: o.robberSteal,
    robberToll: o.robberToll,
    friendlyRobber: o.friendlyRobber,
    dice: o.dice,
    pairedExtremes: o.pairedExtremes,
    startingResources: o.startingResources,
    devCardMix: o.devCardMix,
    seatBidding: o.seatBidding,
    numberPlacement: placementFor(o.mapKind),
    specialBuild: true, // RULES §4.4 (D267): only takes effect with 5 or 6 players
  };
  return config;
}
