/**
 * bug-reports/2026-12-01-bot-hoards-26-cards.json (owner: "a bot got to 24+ cards and was never made to discard").
 * Not a rules bug: every 7 in the game made everyone over 7 cards discard half (checked below); there was simply
 * a 27-turn run without a 7. The bot sat on brick and wool because it only traded when 1-2 cards short of a city.
 * Fixed in the bot: a big hand is now traded toward any build the bank can complete (botSpending.test.ts).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, totalCards, type GameLog } from '../../src';

const file = fileURLToPath(
  new URL('../../../../bug-reports/2026-12-01-bot-hoards-26-cards.json', import.meta.url),
);
const log = JSON.parse(readFileSync(file, 'utf8')) as GameLog;

describe('regression 2026-12-01: bot hoards cards', () => {
  it('RULES §6.1 every 7 makes each player over the limit discard half, rounded down', () => {
    let s = createGame(log.config, log.map, log.seed);
    let sevens = 0;
    for (const a of log.actions) {
      const r = applyAction(s, a);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      if (r.events.some((e) => e.type === 'DiceRolled' && e.total === 7)) {
        sevens++;
        const pending = r.state.phase.kind === 'discard' ? r.state.phase.pending : {};
        for (const p of s.players) {
          const n = totalCards(p.resources);
          expect(pending[p.id]).toBe(n > log.config.discardLimit ? Math.floor(n / 2) : undefined);
        }
      }
      s = r.state;
    }
    expect(sevens).toBeGreaterThan(5);
  });
});
