/**
 * Small toolkit for building procedural low-poly scenery (ART_DIRECTION.md): every part is a geometry with a
 * per-vertex colour, transformed into place and merged into one mesh per layer, so a whole island of props is a
 * handful of draw calls. Decorative randomness comes from a seeded PRNG so a board always looks the same.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Deterministic PRNG for decoration only (never game logic). */
export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

const tmpColor = new THREE.Color();

/** Collects coloured parts and merges them. */
export class Kit {
  private parts: THREE.BufferGeometry[] = [];
  /**
   * While set (the ground height under the prop), what is added sways in the wind (owner 2026-12-03: trees and
   * wheat should feel the wind the sea has): each vertex gets its height above the ground, which the wind shader
   * (wind.ts) uses so tops move and roots stay put. Null: does not sway.
   */
  sway: number | null = null;

  private markSway(g: THREE.BufferGeometry) {
    const pos = g.getAttribute('position');
    const w = new Float32Array(pos.count);
    if (this.sway !== null) for (let i = 0; i < pos.count; i++) w[i] = Math.max(0, pos.getY(i) - this.sway);
    g.setAttribute('sway', new THREE.BufferAttribute(w, 1));
  }

  /**
   * Adds a geometry painted one colour (with optional per-vertex jitter so faces differ slightly, which reads as
   * hand-painted under flat shading).
   */
  add(
    geom: THREE.BufferGeometry,
    color: THREE.ColorRepresentation,
    m: THREE.Matrix4,
    jitter = 0,
    rand: () => number = Math.random,
  ): void {
    const g = geom.index ? geom.toNonIndexed() : geom.clone();
    g.deleteAttribute('uv');
    if (g.getAttribute('uv1')) g.deleteAttribute('uv1');
    g.applyMatrix4(m);
    this.markSway(g);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    tmpColor.set(color);
    // One shade per triangle, so jitter shows as faceted variation.
    for (let tri = 0; tri < n; tri += 3) {
      const k = jitter ? 1 + (rand() - 0.5) * 2 * jitter : 1;
      for (let v = tri; v < tri + 3 && v < n; v++) {
        colors[v * 3] = Math.min(1, tmpColor.r * k);
        colors[v * 3 + 1] = Math.min(1, tmpColor.g * k);
        colors[v * 3 + 2] = Math.min(1, tmpColor.b * k);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    this.parts.push(g);
  }

  /** Adds a geometry that already has a colour attribute. */
  addColored(geom: THREE.BufferGeometry, m: THREE.Matrix4): void {
    const g = geom.index ? geom.toNonIndexed() : geom.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(m);
    this.markSway(g);
    g.computeVertexNormals();
    this.parts.push(g);
  }

  get empty() {
    return this.parts.length === 0;
  }

  build(material: THREE.Material): THREE.Mesh | null {
    if (!this.parts.length) return null;
    const merged = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    if (!merged) return null;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Matrix helper: translate, rotate (Euler XYZ, radians), scale. */
export function mat(
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
}

/** Moves every vertex a little, for rocks and crags (keeps the geometry closed by jittering shared positions). */
export function roughen(
  geom: THREE.BufferGeometry,
  amount: number,
  rand: () => number,
): THREE.BufferGeometry {
  const g = geom.clone();
  const pos = g.getAttribute('position');
  const seen = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let d = seen.get(key);
    if (!d) {
      d = [(rand() - 0.5) * amount, (rand() - 0.5) * amount, (rand() - 0.5) * amount];
      seen.set(key, d);
    }
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  return g;
}

/** Spots in a ring around the hex centre, avoiding the token (centre) and the six corners (settlements). */
export function ringSpots(
  rand: () => number,
  n: number,
  rMin = 0.38,
  rMax = 0.72,
): { x: number; z: number; s: number }[] {
  const out: { x: number; z: number; s: number }[] = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 40) {
    const a = rand() * Math.PI * 2;
    const d = rMin + rand() * (rMax - rMin);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    // corners of a pointy-top hex sit at angles -30 + 60k (radius 1): keep 0.3 away
    let nearCorner = false;
    for (let k = 0; k < 6; k++) {
      const ca = ((-30 + 60 * k) * Math.PI) / 180;
      if (Math.hypot(x - Math.cos(ca) * 0.95, z - Math.sin(ca) * 0.95) < 0.34) nearCorner = true;
    }
    if (nearCorner) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.17)) continue;
    out.push({ x, z, s: 0.85 + rand() * 0.35 });
  }
  return out;
}

/**
 * How far a tile-local point reaches toward the nearest hex edge (edge midpoints sit at 0.866 along 0°, 60°, …).
 * Roads lie along the edges, so scenery must stay well inside them (owner: props overlapping roads looked janky).
 */
export function edgeReach(x: number, z: number): number {
  let m = 0;
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    m = Math.max(m, x * Math.cos(a) + z * Math.sin(a));
  }
  return m;
}

/** Inner limit for scenery: an object of radius `rad` centred here never reaches a road or a building. */
export const SCENERY_LIMIT = 0.78;

/** Pulls a point toward the tile centre until an object of radius `rad` there stays clear of roads. */
export function keepIn(x: number, z: number, rad = 0.1): [number, number] {
  const lim = SCENERY_LIMIT - rad;
  const m = edgeReach(x, z);
  if (m <= lim) return [x, z];
  const f = lim / m;
  return [x * f, z * f];
}
