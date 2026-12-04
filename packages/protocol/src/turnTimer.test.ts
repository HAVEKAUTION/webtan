import { describe, expect, it } from 'vitest';
import { formatTurnSeconds, isTurnSeconds } from './clock';

describe('custom turn timers (D255, owner 2026-12-05: "seconds and minutes")', () => {
  it('any whole number of seconds from 15 s to 30 minutes, or off', () => {
    for (const t of [0, 15, 45, 60, 137, 300, 1800]) expect(isTurnSeconds(t)).toBe(true);
    for (const t of [-1, 1, 14, 1801, 30.5, Number.NaN, '60', null]) expect(isTurnSeconds(t)).toBe(false);
  });
  it('reads naturally', () => {
    expect(formatTurnSeconds(0)).toBe('Off');
    expect(formatTurnSeconds(45)).toBe('45 seconds');
    expect(formatTurnSeconds(60)).toBe('1 minute');
    expect(formatTurnSeconds(90)).toBe('1 min 30 s');
    expect(formatTurnSeconds(300)).toBe('5 minutes');
  });
});
