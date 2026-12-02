import { describe, expect, it } from 'vitest';
import { LOOP_FADE, timeToHandOver } from './musicDeck';

describe('music loops without a seam (owner 2026-12-04: fade out, stop, abrupt start)', () => {
  it('hands over to the other player in the last few seconds, not before', () => {
    expect(timeToHandOver(180, 170)).toBe(false);
    expect(timeToHandOver(180, 180 - LOOP_FADE)).toBe(true);
    expect(timeToHandOver(180, 179.5)).toBe(true);
  });
  it('waits while the length is unknown, and never cross-fades a clip too short to overlap', () => {
    expect(timeToHandOver(NaN, 5)).toBe(false);
    expect(timeToHandOver(Infinity, 5)).toBe(false);
    expect(timeToHandOver(8, 7)).toBe(false);
  });
});
