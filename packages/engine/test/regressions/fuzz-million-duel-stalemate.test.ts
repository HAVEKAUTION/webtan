/**
 * bug-reports/fuzz-million-12968.json (the million-game run, D167): a random-bot duel to 15 where both players sat on
 * 14 with every road used, every city built and the development deck empty, so nobody could ever score again and
 * the game ran to the 1,500-turn cap. RULES §11.3 now ends such a game.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkInvariants, replay, totalPoints, type GameLog } from '../../src';
import { STALL_ROUNDS } from '../../src/rules/stalemate';

const file = fileURLToPath(new URL('../../../../bug-reports/fuzz-million-12968.json', import.meta.url));
const report = JSON.parse(readFileSync(file, 'utf8')) as { log: GameLog };

describe('regression fuzz-million-12968: unwinnable duel', () => {
  it('RULES §11.3 stalemate ends the game: most points wins, ties to whoever reached them first', () => {
    const r = replay(report.log);
    const s = r.state;
    expect(s.endReason).toBe('stalemate');
    expect(s.winner).not.toBeNull();
    expect(s.devDeck).toHaveLength(0);
    expect(s.turn.number - s.stall!.since).toBeGreaterThanOrEqual(STALL_ROUNDS * s.players.length);
    const pts = s.players.map((_, p) => totalPoints(s, p));
    expect(pts[s.winner!]).toBe(Math.max(...pts));
    const tied = pts.flatMap((v, p) => (v === pts[s.winner!] ? [p] : []));
    for (const p of tied) expect(s.stall!.reached[s.winner!]!).toBeLessThanOrEqual(s.stall!.reached[p]!);
    expect(checkInvariants(s)).toEqual([]);
    // well before the old 1,500-turn cap
    expect(s.turn.number).toBeLessThan(1500);
  });
});
