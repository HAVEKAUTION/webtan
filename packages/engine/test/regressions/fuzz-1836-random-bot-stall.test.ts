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
  it('the saved game replays cleanly with all invariants holding', () => {
    const r = replay(report.log);
    expect(r.error).toBeUndefined();
    expect(r.state.actionCount).toBe(report.log.actions.length);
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
