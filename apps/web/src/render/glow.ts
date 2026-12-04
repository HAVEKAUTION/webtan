/**
 * The glow on the tiles that produce after a roll (a brightness fade over GLOW_MS). Every tile's level is worked
 * out each frame, not only the glowing ones: when a new roll came before the last glow had faded, the old tiles
 * used to keep their half-faded glow for good, which showed as one or two off-coloured hexes (owner reports,
 * 2026-12-05 in Discord: a Hills and a Forest hex, the two tiles of one number; D254).
 */
export const GLOW_MS = 1800;

export interface Glow {
  hexes: number[];
  start: number;
}

/** Glow level per tile (0 = its own colour) at `now`, and whether the glow is over. */
export function glowLevels(glow: Glow, now: number, tiles: number): { levels: number[]; done: boolean } {
  const k = (now - glow.start) / GLOW_MS;
  const v = k >= 1 || k < 0 ? 0 : Math.sin(k * Math.PI) * 0.55;
  const levels = new Array<number>(tiles).fill(0);
  for (const h of glow.hexes) if (h >= 0 && h < tiles) levels[h] = v;
  return { levels, done: k >= 1 };
}
