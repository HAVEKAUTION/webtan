import { describe, expect, it } from 'vitest';
import { IDLE_AFTER_MS, frameGap, shouldDraw } from './pacing';

const idle = IDLE_AFTER_MS + 1;

describe('frame pacing (D210)', () => {
  it('draws every frame while the player is touching the board or something of the game moves', () => {
    expect(frameGap({ sinceInputMs: 10, busy: false, touch: true, calm: false })).toBe(0);
    expect(frameGap({ sinceInputMs: idle, busy: true, touch: true, calm: true })).toBe(0);
  });
  it('phones draw 30 a second when idle, computers stay at full speed, Still draws 10', () => {
    expect(frameGap({ sinceInputMs: idle, busy: false, touch: true, calm: false })).toBe(33);
    expect(frameGap({ sinceInputMs: idle, busy: false, touch: false, calm: false })).toBe(0);
    expect(frameGap({ sinceInputMs: idle, busy: false, touch: false, calm: true })).toBe(100);
  });
  it('a 60 Hz screen at a 33 ms gap draws every second frame', () => {
    let last = 0;
    let drawn = 0;
    for (let f = 1; f <= 60; f++) {
      const now = f * (1000 / 60);
      if (shouldDraw(now, last, 33)) {
        drawn++;
        last = now;
      }
    }
    expect(drawn).toBe(30);
  });
});
