import { describe, expect, it } from 'vitest';
import { nowCloseToWin } from './closeToWin';

describe('close-to-winning alert (owner 2026-12-03)', () => {
  it('fires once when another player first reaches two points from victory', () => {
    expect(nowCloseToWin([5, 7, 3, 2], [5, 8, 3, 2], 10, 0)).toEqual([1]);
    expect(nowCloseToWin([5, 8, 3, 2], [5, 9, 3, 2], 10, 0)).toEqual([]); // already past the line
    expect(nowCloseToWin(null, [9, 9, 9, 9], 10, 0)).toEqual([]); // a loaded game stays quiet
  });
  it('never for yourself, and follows the table’s target', () => {
    expect(nowCloseToWin([7, 0], [8, 0], 10, 0)).toEqual([]);
    expect(nowCloseToWin([12, 0], [13, 0], 15, 1)).toEqual([0]);
  });
});
