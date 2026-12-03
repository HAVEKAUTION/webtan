/**
 * A proper boat hull (owner 2026-12-05: "make them more boat like, the same detail as the other builders"): lofted
 * from cross-sections along its length instead of a flat outline pushed down. It has a curved sheer (higher at bow
 * and stern), a rounded bilge, a keel line that rises to a raked stem at the bow, and a flat transom at the stern.
 *
 * Local frame: bow along +x, from x = STERN to x = BOW; deck edge around y = 0.05, keel at y = -0.035.
 * The outside faces outward (front-face only materials see it).
 */
import * as THREE from 'three';

export const STERN = -0.24;
export const BOW = 0.31;
const STATIONS = 14;
const SEG = 8; // around each cross-section, port deck edge to starboard deck edge

const smoothstep = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Shape of the hull at u (0 stern .. 1 bow): half-beam, deck-edge height and keel height. */
export function section(u: number): { beam: number; top: number; keel: number } {
  const beam =
    0.08 *
    (u < 0.45
      ? 0.8 + 0.2 * Math.sin((u / 0.45) * (Math.PI / 2))
      : Math.max(0.03, Math.cos(((u - 0.45) / 0.55) * (Math.PI / 2))) ** 0.75);
  const top = 0.05 + 0.028 * smoothstep(0.55, 1, u) ** 1.4 + 0.022 * smoothstep(0.35, 0, u);
  const keel = -0.035 + 0.055 * smoothstep(0.72, 1, u) ** 1.6;
  return { beam, top, keel };
}

/** A point on the hull: station u, around-angle th (0 = port deck edge, PI/2 = keel, PI = starboard deck edge). */
function point(u: number, th: number, inset = 0): THREE.Vector3 {
  const { beam, top, keel } = section(u);
  const x = STERN + (BOW - STERN) * u;
  const b = Math.max(0, beam - inset);
  // fuller below (a firm bilge), straighter near the deck
  const down = Math.sin(th) ** 0.7;
  return new THREE.Vector3(x, top - (top - keel) * down, -b * Math.cos(th));
}

function push(out: number[], ...ps: THREE.Vector3[]) {
  for (const p of ps) out.push(p.x, p.y, p.z);
}

/**
 * The hull skin between around-angles th0 and th1 (so a band can be painted its own colour), plus the transom
 * for that band when `transom` is set.
 */
export function hullBand(th0: number, th1: number, transom = true): THREE.BufferGeometry {
  const pos: number[] = [];
  const steps = Math.max(1, Math.round(((th1 - th0) / Math.PI) * SEG));
  for (let i = 0; i < STATIONS; i++) {
    const u0 = i / STATIONS;
    const u1 = (i + 1) / STATIONS;
    for (let j = 0; j < steps; j++) {
      const a0 = th0 + ((th1 - th0) * j) / steps;
      const a1 = th0 + ((th1 - th0) * (j + 1)) / steps;
      const p00 = point(u0, a0);
      const p10 = point(u1, a0);
      const p11 = point(u1, a1);
      const p01 = point(u0, a1);
      push(pos, p00, p10, p11, p00, p11, p01);
    }
  }
  if (transom) {
    // flat stern: a fan from the middle of the stern section
    const c = point(0, Math.PI / 2);
    c.y = (section(0).top + section(0).keel) / 2;
    for (let j = 0; j < steps; j++) {
      const a0 = th0 + ((th1 - th0) * j) / steps;
      const a1 = th0 + ((th1 - th0) * (j + 1)) / steps;
      push(pos, c, point(0, a0), point(0, a1));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The deck, `drop` below the deck edge, and the inside of the bulwarks above it (seen from above). */
export function deckGeom(drop = 0.009, wall = 0.006): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i < STATIONS; i++) {
    const u0 = i / STATIONS;
    const u1 = (i + 1) / STATIONS;
    const at = (u: number, side: 1 | -1, inset: number, dy: number) => {
      const p = point(u, side < 0 ? 0 : Math.PI, inset);
      p.y -= dy;
      return p;
    };
    const pa = at(u0, -1, wall, drop);
    const sa = at(u0, 1, wall, drop);
    const pb = at(u1, -1, wall, drop);
    const sb = at(u1, 1, wall, drop);
    push(pos, pa, sa, sb, pa, sb, pb); // deck, facing up
    for (const side of [-1, 1] as const) {
      // inner face of the bulwark, facing in toward the deck
      const lo0 = at(u0, side, wall, drop);
      const lo1 = at(u1, side, wall, drop);
      const hi0 = at(u0, side, wall, 0);
      const hi1 = at(u1, side, wall, 0);
      if (side < 0) push(pos, lo0, lo1, hi1, lo0, hi1, hi0);
      else push(pos, lo0, hi1, lo1, lo0, hi0, hi1);
      // cap rail on top of the bulwark
      const o0 = at(u0, side, 0, 0);
      const o1 = at(u1, side, 0, 0);
      if (side < 0) push(pos, o0, hi0, hi1, o0, hi1, o1);
      else push(pos, o0, o1, hi1, o0, hi1, hi0);
    }
  }
  // inside of the transom
  const s = (side: 1 | -1, dy: number) => {
    const p = point(0, side < 0 ? 0 : Math.PI, wall);
    p.x += wall;
    p.y -= dy;
    return p;
  };
  push(pos, s(-1, drop), s(1, 0), s(1, drop), s(-1, drop), s(-1, 0), s(1, 0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The whole hull in one piece (small boats and the wreck). */
export function hullGeom(): THREE.BufferGeometry {
  return hullBand(0, Math.PI);
}

/** Where the deck is at a point along the hull (for placing things on it). */
export function deckY(x: number, drop = 0.009): number {
  const u = (x - STERN) / (BOW - STERN);
  return section(Math.min(1, Math.max(0, u))).top - drop;
}

/** Half-width of the hull at x, at the deck edge. */
export function beamAt(x: number): number {
  return section(Math.min(1, Math.max(0, (x - STERN) / (BOW - STERN)))).beam;
}
