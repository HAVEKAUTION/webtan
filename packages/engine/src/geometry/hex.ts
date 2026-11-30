/** Pointy-top axial hex coordinates (BOARD_GEOMETRY.md). */

export interface Hex {
  readonly q: number;
  readonly r: number;
}

/** Clockwise from East: E, SE, SW, W, NW, NE. */
export const DIRECTIONS: readonly Hex[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

export function dir(i: number): Hex {
  return DIRECTIONS[((i % 6) + 6) % 6] as Hex;
}

export function addHex(a: Hex, b: Hex): Hex {
  return { q: a.q + b.q, r: a.r + b.r };
}

export function scaleHex(a: Hex, k: number): Hex {
  return { q: a.q * k, r: a.r * k };
}

export function neighbor(h: Hex, i: number): Hex {
  return addHex(h, dir(i));
}

export function hexKey(h: Hex): string {
  return `${h.q},${h.r}`;
}

export function compareHex(a: Hex, b: Hex): number {
  return a.q - b.q || a.r - b.r;
}

export function hexDistance(a: Hex, b: Hex): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** All hexes within `radius` of the origin, row by row (r ascending, then q ascending). */
export function hexesInRadius(radius: number): Hex[] {
  const out: Hex[] = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) {
      if (Math.abs(q + r) <= radius) out.push({ q, r });
    }
  }
  return out;
}

/**
 * The ring at `radius` around the origin, starting at corner `dir(startCorner) * radius` and walking
 * clockwise. radius 0 → [origin].
 */
export function ring(radius: number, startCorner = 0): Hex[] {
  if (radius === 0) return [{ q: 0, r: 0 }];
  const out: Hex[] = [];
  let h = scaleHex(dir(startCorner), radius);
  for (let side = 0; side < 6; side++) {
    const step = dir(startCorner + 2 + side);
    for (let i = 0; i < radius; i++) {
      out.push(h);
      h = addHex(h, step);
    }
  }
  return out;
}

/** Render-only pixel centre (size = circumradius). Never used for game logic. */
export function hexToPixel(h: Hex, size = 1): { x: number; y: number } {
  return { x: size * Math.sqrt(3) * (h.q + h.r / 2), y: size * 1.5 * h.r };
}
