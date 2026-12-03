/**
 * Real dice thrown onto the board (owner 2026-12-02: the flat dice were "bland"; then "they don't feel like they
 * really hit and roll the board, it feels like it's trying to reach a number"). On each roll two cubes are thrown
 * in from the camera's side and a real physics simulation (cannon-es: gravity, bounces, friction, the dice knocking
 * each other) runs to the end before anything is drawn. Whichever face happens to land up is then *relabelled* to
 * the engine's roll: the die's faces are turned inside it (a proper die turn, so opposite faces still add to 7)
 * before it is shown. So the motion is honest physics and the result is still exactly the engine's, which decided
 * the roll first. Purely a show: nothing waits for the dice. Off with still motion (the HUD dice show the faces).
 */
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { THEME } from '../ui/theme';

/** Edge length of a die, in board units (a tile is about 1 across). */
const SIZE = 0.3;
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

/** Unit normal of each BoxGeometry side, in SIDE_VALUES order. */
const NORMALS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];

/** The side of a die (index into SIDE_VALUES) facing up when the die is turned by `q`. */
export function sideUp(q: THREE.Quaternion): number {
  let best = 0;
  let top = -Infinity;
  NORMALS.forEach((n, i) => {
    const y = n.clone().applyQuaternion(q).y;
    if (y > top) {
      top = y;
      best = i;
    }
  });
  return best;
}

/**
 * A turn of the die's faces inside it so that face `value` sits where side `side` is: then the side that landed
 * up shows `value`. It is a rotation of the whole cube, so the die still looks like a real die.
 */
export function relabel(side: number, value: number): THREE.Quaternion {
  return faceUp(SIDE_VALUES[side]!).invert().multiply(faceUp(value));
}

const STEP = 1 / 120;
const FRAME_MS = 1000 / 60;
const MAX_SECONDS = 4;

interface Throw {
  die: THREE.Mesh;
  /** position and rotation, one per 60th of a second */
  frames: { p: THREE.Vector3; q: THREE.Quaternion }[];
  fix: THREE.Quaternion;
  start: number;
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

  /**
   * Throw both dice toward `land` (a point on the board at height `top`) from the camera's side. `zoom` grows them
   * when the camera is further out, like the number tokens, so they read at any distance.
   */
  toss(
    values: [number, number],
    land: THREE.Vector3,
    camera: THREE.Vector3,
    top: number,
    now: number,
    zoom = 1,
  ) {
    const toward = new THREE.Vector3(land.x - camera.x, 0, land.z - camera.z);
    if (toward.lengthSq() < 1e-6) toward.set(0, 0, -1);
    toward.normalize();
    const side = new THREE.Vector3(-toward.z, 0, toward.x);
    const size = SIZE * zoom;

    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22 * zoom, 0), allowSleep: true });
    const felt = new CANNON.Material('board');
    const ivory = new CANNON.Material('die');
    world.addContactMaterial(new CANNON.ContactMaterial(felt, ivory, { friction: 0.35, restitution: 0.32 }));
    world.addContactMaterial(new CANNON.ContactMaterial(ivory, ivory, { friction: 0.2, restitution: 0.45 }));
    const ground = new CANNON.Body({ mass: 0, material: felt, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    ground.position.set(0, top, 0);
    world.addBody(ground);

    const bodies = values.map((_, i) => {
      const lane = (i === 0 ? -1 : 1) * (0.22 + Math.random() * 0.1) * zoom;
      const from = new THREE.Vector3(land.x, top + 1.1 * zoom, land.z)
        .addScaledVector(toward, -(1.7 + Math.random() * 0.3) * zoom)
        .addScaledVector(side, lane);
      const b = new CANNON.Body({
        mass: 1,
        material: ivory,
        shape: new CANNON.Box(new CANNON.Vec3(size / 2, size / 2, size / 2)),
        linearDamping: 0.12,
        angularDamping: 0.12,
        sleepSpeedLimit: 0.06 * zoom,
        sleepTimeLimit: 0.25,
      });
      b.position.set(from.x, from.y, from.z);
      b.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      // thrown forward and slightly in, with a random spin, like a hand releasing them
      const speed = (2.6 + Math.random() * 0.8) * zoom;
      const v = toward
        .clone()
        .multiplyScalar(speed)
        .addScaledVector(side, -lane * 0.6);
      b.velocity.set(v.x, -0.5 * zoom, v.z);
      b.angularVelocity.set(
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30,
      );
      world.addBody(b);
      return b;
    });

    const frames: Throw['frames'][] = [[], []];
    const per = Math.round(FRAME_MS / 1000 / STEP);
    for (let n = 0; n * STEP < MAX_SECONDS; n++) {
      world.step(STEP);
      if (n % per === 0)
        bodies.forEach((b, i) =>
          frames[i]!.push({
            p: new THREE.Vector3(b.position.x, b.position.y, b.position.z),
            q: new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w),
          }),
        );
      if (bodies.every((b) => b.sleepState === CANNON.Body.SLEEPING)) break;
    }

    this.throws = values.map((v, i) => {
      const die = this.dice[i]!;
      die.scale.setScalar(zoom);
      die.visible = true;
      const end = frames[i]![frames[i]!.length - 1]!.q;
      return { die, frames: frames[i]!, fix: relabel(sideUp(end), v), start: now };
    });
    this.tick(now);
  }

  /** Dice are in the air or fading (the board draws every frame meanwhile). */
  get rolling(): boolean {
    return this.throws.length > 0;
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
      const f = Math.min(t.frames.length - 1, Math.max(0, Math.floor((now - t.start) / FRAME_MS)));
      const fr = t.frames[f]!;
      t.die.position.copy(fr.p);
      t.die.quaternion.copy(fr.q).multiply(t.fix);
      const age = now - t.start - t.frames.length * FRAME_MS - HOLD_MS;
      if (age > 0) fade = Math.min(fade, 1 - age / FADE_MS);
      if (age < FADE_MS) done = false;
    }
    for (const m of this.mats) m.opacity = THREE.MathUtils.clamp(fade, 0, 1);
    if (done) this.clear();
  }
}
