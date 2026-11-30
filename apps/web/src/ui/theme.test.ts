import { describe, expect, it } from 'vitest';
import { COLORBLIND_PLAYERS, THEME, colorById, setColorBlind } from './theme';

/** WCAG relative luminance of a #rrggbb colour. */
function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('colour-blind palette (accessibility)', () => {
  it('switches every player colour and switches back', () => {
    const standard = [...THEME.players];
    setColorBlind(true);
    expect(colorById(0)).toBe(COLORBLIND_PLAYERS[0]);
    expect(THEME.players).toEqual(COLORBLIND_PLAYERS);
    setColorBlind(false);
    expect(THEME.players).toEqual(standard);
  });

  it('the pairs most often confused differ clearly in lightness', () => {
    const [red, , orange, , purple, pink] = COLORBLIND_PLAYERS as string[];
    expect(Math.abs(lum(red!) - lum(orange!))).toBeGreaterThan(0.2);
    expect(Math.abs(lum(purple!) - lum(pink!))).toBeGreaterThan(0.3);
    expect(new Set(COLORBLIND_PLAYERS).size).toBe(COLORBLIND_PLAYERS.length);
  });
});
