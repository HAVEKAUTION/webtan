/**
 * bug-reports/fuzz-fuzz-1836.json: four random bots hit the 1,500-turn cap. Not an engine bug (every action
 * was legal and all invariants held); purely random bank trades never gathered a city's 3 ore + 2 grain on a
 * board where three players had no ore income. Fixed by making randomBot's bank trades mostly goal-directed.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkInvariants, playBotGame, randomBot, replay, type GameLog } from '../../src';

const file = fileURLToPath(new URL('../../../../bug-reports/fuzz-fuzz-1836.json', import.meta.url));
const report = JSON.parse(readFileSync(file, 'utf8')) as { log: GameLog };

describe('regression fuzz-1836: random-bot stall', () => {
  it('the saved game replays with all invariants holding, and RULES §11.3 now ends it (D167)', () => {
    const r = replay(report.log);
    // nobody's points moved for 50 rounds with the deck empty: the stalemate rule ended the game there
    expect(r.state.endReason).toBe('stalemate');
    expect(r.error?.error.code).toBe('GAME_OVER');
    expect(checkInvariants(r.state)).toEqual([]);
  });

  it('the same seed now finishes with a winner', () => {
    const r = playBotGame({
      seed: 'fuzz-1836',
      mapKind: 'randomConstrained',
      config: { playerCount: 4 },
      bots: [randomBot],
    });
    expect(r.failure).toBeUndefined();
    expect(r.state.winner).not.toBeNull();
  });
});
