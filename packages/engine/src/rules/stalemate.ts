/**
 * RULES §11.3 stalemate (D167): a game nobody can win any more must still end. The million-game simulation found
 * duels where both players had used every road, built every city and emptied the development deck at 14 of 15
 * points, so nobody could ever score again. Rule: once the development deck is empty, if nobody's points (hidden
 * ones included) have changed for STALL_ROUNDS full rounds, the game ends when that turn ends. Most points wins; on
 * a tie, the tied player who reached their total first (they held it longest).
 */
import { totalPoints, type Ctx } from './common';
import type { GameState } from '../state';

export const STALL_ROUNDS = 50;

/** Call after each turn ends (the new turn has started). Never mutates `s.stall`: it is shared with older states. */
export function checkStalemate(s: GameState, ctx: Ctx): void {
  if (s.phase.kind === 'setup' || s.phase.kind === 'gameOver') return;
  const turn = s.turn.number;
  const pts = s.players.map((_, p) => totalPoints(s, p));
  const old = s.stall;
  if (!old) {
    s.stall = { since: turn, points: pts, reached: pts.map(() => turn) };
    return;
  }
  const changed = pts.some((v, p) => v !== old.points[p]);
  s.stall = {
    since: changed ? turn : old.since,
    points: pts,
    reached: pts.map((v, p) => (v > (old.points[p] ?? 0) ? turn : (old.reached[p] ?? turn))),
  };
  if (s.devDeck.length > 0 || turn - s.stall.since < STALL_ROUNDS * s.players.length) return;
  const best = Math.max(...pts);
  const tied = pts.flatMap((v, p) => (v === best ? [p] : []));
  const winner = tied.reduce((a, b) => (s.stall!.reached[b]! < s.stall!.reached[a]! ? b : a));
  s.phase = { kind: 'gameOver' };
  s.winner = winner;
  s.endReason = 'stalemate';
  s.tradeOffer = null;
  ctx.events.push({ type: 'GameWon', player: winner, points: best, stalemate: true });
}
