/**
 * Quick game (D273, docs/audit/07 section 2): one click from Solo to a short game. You and three Normal bots on a
 * standard island, first to 8 points, bots at Fast speed: about 20 minutes instead of 40. Your profile name and
 * colour, no turn timer, a fresh random island. Counts for progress like any other solo game.
 */
import { DEFAULT_CONFIG, generateMap, mapSizeFor } from '@webtan/engine';
import { PLAYER_COLOR_NAMES } from '@webtan/protocol';
import { LocalSession, clearSave } from '../session/local';
import { secureSeed, type SeatInfo } from '../session/types';
import { loadProfile } from '../profile';

export const QUICK_POINTS = 8;
const PLAYERS = 4;
const FAST_BOTS_MS = 350;

export function quickSession(): LocalSession {
  const profile = loadProfile();
  const mine = profile.color;
  const others = PLAYER_COLOR_NAMES.map((_, i) => i).filter((i) => i !== mine);
  const colors = [mine, ...others.slice(0, PLAYERS - 1)];
  const seats: SeatInfo[] = colors.map((color, i) => ({
    name: i === 0 ? profile.name.trim() || 'You' : `${PLAYER_COLOR_NAMES[color]} bot`,
    kind: i === 0 ? 'human' : 'bot',
    connected: true,
    color,
  }));
  const seed = secureSeed();
  const config = { ...DEFAULT_CONFIG, playerCount: PLAYERS, victoryPoints: QUICK_POINTS, specialBuild: true };
  clearSave();
  return LocalSession.create(
    config,
    generateMap('randomConstrained', seed, { biome: 'standard', size: mapSizeFor(PLAYERS) }),
    seed,
    seats,
    FAST_BOTS_MS,
    'normal',
    0,
  );
}
