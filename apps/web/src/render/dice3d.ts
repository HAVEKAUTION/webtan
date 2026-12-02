/**
 * Real dice thrown onto the board (owner 2026-12-02: the flat spinning dice were "bland" and turned on a "weird
 * axis"). On each roll two cubes are tossed in from the camera's side, tumble, bounce and settle with the rolled
 * faces up, near the middle of the view; then they fade away. Purely a show: the engine has already decided the
 * roll and nothing waits for the dice. Off with still motion (the HUD dice show the faces instead).
 *
 * The landing is scripted (not a physics engine): each die ends exactly on its rolled face, every time.
 */
import * as THREE from 'three';
import { THEME } from '../ui/theme';

/** Edge length of a die, in board units (a tile is about 1 across). */
const SIZE = 0.3;
const TOSS_MS = 1300;
const HOLD_MS = 1300;
const FADE_MS = 400;

/** Which face value each side of a BoxGeometry carries: +x, -x, +y, -y, +z, -z (opposite sides add to 7). */
export const SIDE_VALUES = [3, 4, 1, 6, 2, 5];

/** Rotation that turns face `v` to the top (+y). */
export function faceUp(v: number): THREE.Quaternion {
  const q = new THREE.Quaternion();
  const X = new THREE.Vector3(1, 0, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  if (v === 6) q.setFromAxisAngle(X, Math.PI);
  else if (v === 2) q.setFromAxisAngle(X, -Math.PI / 2);
  else if (v === 5) q.setFromAxisAngle(X, Math.PI / 2);
  else if (v === 3) q.setFromAxisAngle(Z, Math.PI / 2);
  else if (v === 4) q.setFromAxisAngle(Z, -Math.PI / 2);
  return q;
}

/** Pip positions on a 0..1 square, per face value. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.27, 0.27],
    [0.5, 0.5],
    [0.73, 0.73],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.27, 0.25],
    [0.73, 0.25],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.75],
    [0.73, 0.75],
  ],
};

function faceTexture(v: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = THEME.dice.edge;
  x.fillRect(0, 0, 128, 128);
  x.fillStyle = THEME.dice.body;
  x.beginPath();
  x.roundRect(5, 5, 118, 118, 22);
  x.fill();
  x.fillStyle = v === 1 ? THEME.dice.one : THEME.dice.pip;
  for (const [px, py] of PIPS[v]!) {
    x.beginPath();
    x.arc(px * 128, py * 128, v === 1 ? 17 : 12, 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

interface Throw {
  die: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  end: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  start: number;
}

/** Height above the landing point at moment k (0..1) of the toss: a drop, then two smaller bounces. */
export function bounce(k: number): number {
  if (k < 0.38) return 1 - (k / 0.38) ** 2;
  if (k < 0.62) return 0.22 * Math.sin(((k - 0.38) / 0.24) * Math.PI);
  if (k < 0.78) return 0.06 * Math.sin(((k - 0.62) / 0.16) * Math.PI);
  return 0;
}

export class Dice3D {
  readonly group = new THREE.Group();
  private mats: THREE.MeshStandardMaterial[];
  private dice: THREE.Mesh[];
  private throws: Throw[] = [];

  constructor() {
    this.mats = SIDE_VALUES.map(
      (v) => new THREE.MeshStandardMaterial({ map: faceTexture(v), roughness: 0.45, transparent: true }),
    );
    const geo = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
    this.dice = [0, 1].map(() => {
      const m = new THREE.Mesh(geo, this.mats);
      m.castShadow = true;
      m.visible = false;
      this.group.add(m);
      return m;
    });
    this.group.renderOrder = 5;
  }

  /** Toss both dice toward `land` (a point on the board surface at height `top`), coming from the camera's side. */
  /**
   * `zoom` grows the dice when the camera is further out, like the number tokens, so they read at any distance.
   */
  toss(
    values: [number, number],
    land: THREE.Vector3,
    camera: THREE.Vector3,
    top: number,
    now: number,
    zoom = 1,
  ) {
    for (const d of this.dice) d.scale.setScalar(zoom);
    const toward = new THREE.Vector3(land.x - camera.x, 0, land.z - camera.z);
    if (toward.lengthSq() < 1e-6) toward.set(0, 0, -1);
    toward.normalize();
    const side = new THREE.Vector3(-toward.z, 0, toward.x);
    const y = top + (SIZE * zoom) / 2;
    this.throws = values.map((v, i) => {
      const die = this.dice[i]!;
      const spread = (i === 0 ? -1 : 1) * (0.2 + Math.random() * 0.08) * zoom;
      const to = new THREE.Vector3(land.x, y, land.z)
        .addScaledVector(side, spread)
        .addScaledVector(toward, (Math.random() - 0.5) * 0.2);
      const from = to
        .clone()
        .addScaledVector(toward, -(1.6 + Math.random() * 0.4))
        .addScaledVector(side, spread * 0.8);
      from.y = y + 1.1;
      const yaw = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.random() * Math.PI * 2,
      );
      const end = yaw.multiply(faceUp(v));
      // tumble mostly forward (rolling away from you), with a little sideways wobble
      const axis = side
        .clone()
        .multiplyScalar(-1)
        .addScaledVector(toward, (Math.random() - 0.5) * 0.6)
        .normalize();
      die.visible = true;
      return { die, from, to, end, axis, spin: Math.PI * (5 + Math.random() * 2), start: now + i * 60 };
    });
  }

  /** Hide the dice at once (a new game, a skip). */
  clear() {
    this.throws = [];
    for (const d of this.dice) d.visible = false;
  }

  tick(now: number) {
    if (!this.throws.length) return;
    let fade = 1;
    let done = true;
    for (const t of this.throws) {
      const k = THREE.MathUtils.clamp((now - t.start) / TOSS_MS, 0, 1);
      const slide = 1 - (1 - k) ** 2;
      t.die.position.lerpVectors(t.from, t.to, slide);
      t.die.position.y = t.to.y + bounce(k) * (t.from.y - t.to.y);
      // turn the remaining spin down to nothing as it settles, ending exactly on the rolled face
      const left = t.spin * (1 - k) ** 3;
      t.die.quaternion.setFromAxisAngle(t.axis, left).multiply(t.end);
      const age = now - t.start - TOSS_MS - HOLD_MS;
      if (age > 0) fade = Math.min(fade, 1 - age / FADE_MS);
      if (age < FADE_MS) done = false;
    }
    for (const m of this.mats) m.opacity = THREE.MathUtils.clamp(fade, 0, 1);
    if (done) this.clear();
  }
}
