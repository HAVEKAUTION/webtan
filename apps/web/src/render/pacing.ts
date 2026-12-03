/**
 * Frame pacing (phones stay cooler in long games, RELEASE_PLAN 0, D210). The sea, boats and windmills always move,
 * so the board can't simply stop drawing; instead, when nobody has touched the screen for a moment and nothing of
 * the game is moving (no piece dropping in, no dice, no glow), it draws fewer frames. Slow scenery looks the same
 * at 30 frames a second; anything the player does brings full speed back at once.
 */

/** How long after the last touch, click, scroll or key the board keeps full speed. */
export const IDLE_AFTER_MS = 1500;

/** The least time between two drawn frames, in ms (0: every frame the browser offers). */
export function frameGap(o: { sinceInputMs: number; busy: boolean; touch: boolean; calm: boolean }): number {
  if (o.busy || o.sinceInputMs < IDLE_AFTER_MS) return 0;
  if (o.calm) return 100; // Motion: Still. Nothing moves; 10 a second only to pick up changes from other players.
  return o.touch ? 33 : 0; // phones and tablets: 30 a second; computers keep their full rate
}

/** Draw this frame? A little slack so 60 Hz screens land on every second frame, not every third. */
export function shouldDraw(now: number, last: number, gap: number): boolean {
  return gap === 0 || now - last >= gap - 4;
}
