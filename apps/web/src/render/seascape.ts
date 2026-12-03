/**
 * Life on the open sea around the island (owner: "something to fill the max zoom-out"): little sailing ships
 * that circle the island and bob on the swell, and a few tiny islets with palms and rocks. Decoration only.
 */
import * as THREE from 'three';
import { createJimbob, dedicationNote, makeFish, type Jimbob } from './jimbob';
import { callShip, keepApart, newShip, stepShip, type Sea } from './shipNav';
import { createRig, windAt, type Rig } from './sails';
import { Kit, mat, rng, roughen } from './kit';
import { BOW, STERN, beamAt, deckGeom, deckY, hullBand, hullGeom } from './hull';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7);
const CONE = new THREE.ConeGeometry(1, 1, 7);
const HEMI = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const DODECA = new THREE.DodecahedronGeometry(1, 0);
const TORUS = new THREE.TorusGeometry(1, 0.3, 5, 10);

/** A thin round spar or rope from a to b (rigging, bowsprit). */
function rod(k: Kit, a: THREE.Vector3, b: THREE.Vector3, r: number, color: string) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5),
    q,
    new THREE.Vector3(r, len, r),
  );
  k.add(CYL, color, m);
}

const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * A little square-rigged trading ship (owner 2026-12-05: "more boat like, the same detail as the other builders"):
 * a lofted hull with a painted stripe in the ship's colour, a deck with planks, bulwarks and a rail, a raised
 * stern cabin with lit windows, a rudder, a bowsprit, shrouds and stays, a crow's nest, gun-port hatches, an
 * anchor, a barrel and a coil of rope. Bow along +x; the sails themselves are in sails.ts.
 */
export function ship(
  color: string,
  seed: number,
  material: THREE.Material,
): { g: THREE.Group; rig: Rig; cargo: THREE.Object3D } {
  const r = rng(seed);
  const k = new Kit();
  const P = Math.PI;
  const dark = '#4a3220';
  const wood = '#7a5030';
  const plank = '#b88a58';
  // hull, painted in bands: dark top strake, the ship's colour, natural wood, and a red bottom under the water
  const bands: [number, number, string][] = [
    [0, 0.2, '#5a3a22'],
    [0.2, 0.36, color],
    [0.36, 0.62, wood],
    [0.62, P - 0.62, '#8e3b2a'],
    [P - 0.62, P - 0.36, wood],
    [P - 0.36, P - 0.2, color],
    [P - 0.2, P, '#5a3a22'],
  ];
  for (const [a, b, c] of bands) k.add(hullBand(a, b), c, mat(0, 0, 0), 0.05, r);
  k.add(deckGeom(), plank, mat(0, 0, 0), 0.04, r);
  for (const z of [-0.045, -0.015, 0.015, 0.045])
    k.add(BOX, '#8d6640', mat(0.02, deckY(0.02) + 0.0006, z, 0, 0, 0, 0.42, 0.0012, 0.0016)); // plank seams
  // keel and stem post, rudder at the stern
  k.add(BOX, dark, mat(0.0, -0.037, 0, 0, 0, 0, 0.44, 0.008, 0.008));
  rod(k, v3(0.24, -0.028, 0), v3(BOW + 0.004, 0.082, 0), 0.006, dark);
  k.add(BOX, dark, mat(STERN - 0.01, 0.0, 0, 0, 0, 0.12, 0.022, 0.075, 0.006));
  // bowsprit, angled up off the bow
  const sprit = v3(BOW + 0.13, 0.12, 0);
  rod(k, v3(0.24, 0.07, 0), sprit, 0.005, dark);
  // raised stern cabin: walls, a roof trimmed in the ship's colour, lit windows aft and along the sides
  const cx0 = STERN + 0.012;
  const cx1 = -0.1;
  const cy = deckY(-0.17);
  const cw = beamAt(-0.17) * 2 - 0.014;
  const ch = 0.045;
  k.add(BOX, '#a8774a', mat((cx0 + cx1) / 2, cy + ch / 2, 0, 0, 0, 0, cx1 - cx0, ch, cw), 0.04, r);
  k.add(BOX, color, mat((cx0 + cx1) / 2, cy + ch + 0.003, 0, 0, 0, 0, cx1 - cx0 + 0.01, 0.006, cw + 0.01));
  for (const z of [-0.03, 0, 0.03])
    k.add(BOX, '#ffd98a', mat(cx0 - 0.0005, cy + ch * 0.55, z, 0, 0, 0, 0.002, 0.014, 0.014));
  for (const side of [-1, 1])
    for (const x of [-0.19, -0.145])
      k.add(BOX, '#ffd98a', mat(x, cy + ch * 0.55, side * (cw / 2 + 0.0005), 0, 0, 0, 0.016, 0.012, 0.002));
  // a little rail round the cabin roof
  for (const side of [-1, 1]) {
    for (const x of [cx0 + 0.005, (cx0 + cx1) / 2, cx1 - 0.005])
      k.add(CYL, dark, mat(x, cy + ch + 0.014, side * (cw / 2), 0, 0, 0, 0.0025, 0.02, 0.0025));
    k.add(
      BOX,
      dark,
      mat((cx0 + cx1) / 2, cy + ch + 0.024, side * (cw / 2), 0, 0, 0, cx1 - cx0, 0.004, 0.004),
    );
  }
  // posts and a rail along the waist
  for (const side of [-1, 1]) {
    for (let x = -0.08; x <= 0.24; x += 0.04) {
      const b = beamAt(x) - 0.003;
      k.add(CYL, dark, mat(x, deckY(x, 0) + 0.01, side * b, 0, 0, 0, 0.0022, 0.02, 0.0022));
    }
    for (let x = -0.08; x < 0.24; x += 0.04)
      rod(
        k,
        v3(x, deckY(x, 0) + 0.02, side * (beamAt(x) - 0.003)),
        v3(x + 0.04, deckY(x + 0.04, 0) + 0.02, side * (beamAt(x + 0.04) - 0.003)),
        0.0025,
        dark,
      );
    // gun-port hatches along the coloured stripe
    for (const x of [-0.04, 0.04, 0.12]) {
      const b = beamAt(x);
      k.add(BOX, '#2a1d14', mat(x, 0.034, side * (b - 0.001), 0, 0, 0, 0.018, 0.012, 0.004));
    }
  }
  // the mast, a crow's nest, yards for the two square sails (the cloth itself is in sails.ts)
  k.add(CYL, dark, mat(0.02, 0.24, 0, 0, 0, 0, 0.008, 0.38, 0.008));
  k.add(CYL, '#6b4426', mat(0.02, 0.4, 0, 0, 0, 0, 0.022, 0.012, 0.022));
  k.add(CYL, '#4a3220', mat(0.02, 0.408, 0, 0, 0, 0, 0.023, 0.003, 0.023));
  k.add(CYL, dark, mat(0.02, 0.375, 0, P / 2, 0, 0, 0.005, 0.22, 0.005));
  k.add(CYL, dark, mat(0.02, 0.21, 0, P / 2, 0, 0, 0.005, 0.26, 0.005));
  // rigging: forestay to the bowsprit, backstay to the stern, shrouds down to each side
  const rope = '#3a2c20';
  const top = v3(0.02, 0.425, 0);
  rod(k, top, sprit, 0.0018, rope);
  rod(k, v3(0.02, 0.39, 0), v3(STERN + 0.02, cy + ch + 0.02, 0), 0.0018, rope);
  for (const side of [-1, 1])
    for (const x of [-0.03, 0.06])
      rod(k, v3(0.02, 0.38, 0), v3(x, deckY(x, 0), side * beamAt(x)), 0.0015, rope);
  // an anchor hanging at the bow, a barrel and a coil of rope on deck
  for (const side of [-1, 1]) {
    const ax = 0.22;
    const az = side * (beamAt(ax) + 0.004);
    k.add(CYL, '#3b3b40', mat(ax, 0.035, az, 0, 0, 0, 0.003, 0.04, 0.003));
    k.add(BOX, '#3b3b40', mat(ax, 0.016, az, 0, 0, 0, 0.026, 0.004, 0.004));
  }
  k.add(CYL, '#7a4f2c', mat(-0.06, deckY(-0.06) + 0.014, 0.035, 0, 0, 0, 0.013, 0.028, 0.013), 0.05, r);
  k.add(CYL, '#5a3a22', mat(-0.06, deckY(-0.06) + 0.014, 0.035, 0, 0, 0, 0.0135, 0.004, 0.0135));
  k.add(TORUS, '#c8b98a', mat(-0.07, deckY(-0.07) + 0.003, -0.035, P / 2, 0, 0, 0.012, 0.012, 0.012));
  const g = new THREE.Group();
  const m = k.build(material);
  if (m) g.add(m);
  const rig = createRig(color, seed);
  g.add(rig.object);
  // goods on deck, shown while the ship is loaded (it picks them up or delivers them at harbours)
  const c = new Kit();
  const dy = deckY(0.12);
  c.add(BOX, '#9a7650', mat(0.1, dy + 0.02, 0.025, 0, 0.2, 0, 0.05, 0.04, 0.045));
  c.add(BOX, '#8a6a44', mat(0.1, dy + 0.02, -0.03, 0, -0.1, 0, 0.045, 0.04, 0.04));
  c.add(CYL, '#7a4f2c', mat(0.155, dy + 0.025, 0, 0, 0, 0, 0.018, 0.05, 0.018));
  c.add(BOX, '#9a7650', mat(0.1, dy + 0.057, 0, 0, 0.5, 0, 0.04, 0.034, 0.04));
  const cargo = c.build(material) ?? new THREE.Group();
  g.add(cargo);
  return { g, rig, cargo };
}

export type Variant = 'palms' | 'lighthouse' | 'fishers' | 'wreck' | 'paradise';

function palm(k: Kit, r: () => number, x: number, z: number, y = 0) {
  const lean = 0.25 + r() * 0.2;
  const top = new THREE.Vector3(x + Math.sin(lean) * 0.25, y + 0.28, z);
  k.add(CYL, '#8a6a44', mat(x + Math.sin(lean) * 0.12, y + 0.14, z, 0, 0, -lean, 0.014, 0.28, 0.014));
  for (let l = 0; l < 6; l++) {
    const la = (l / 6) * 6.28;
    k.add(
      BOX,
      '#3f8a3a',
      mat(
        top.x + Math.cos(la) * 0.06,
        top.y - 0.015,
        top.z + Math.sin(la) * 0.06,
        0,
        -la,
        0.35,
        0.13,
        0.008,
        0.035,
      ),
      0.1,
      r,
    );
  }
}

/** Small islands, each with its own little story so they don't all look alike (owner: islets felt generic). */
export function islet(
  seed: number,
  variant: Variant,
  material: THREE.Material,
  glow: THREE.Material,
): THREE.Group {
  const r = rng(seed);
  const k = new Kit();
  const w = variant === 'lighthouse' ? 0.32 : 0.38 + r() * 0.22;
  const g = new THREE.Group();
  if (variant === 'lighthouse') {
    // a rocky stack with a striped lighthouse whose lamp glows
    for (let i = 0; i < 5; i++) {
      const a = r() * 6.28;
      const s = 0.12 + r() * 0.1;
      k.add(
        roughen(DODECA, 0.3, r),
        '#7c838b',
        mat(Math.cos(a) * 0.12, s * 0.3, Math.sin(a) * 0.1, r(), r(), r(), s),
        0.1,
        r,
      );
    }
    k.add(CYL, '#f4efe4', mat(0, 0.36, 0, 0, 0, 0, 0.07, 0.36, 0.07));
    for (const y of [0.25, 0.41]) k.add(CYL, '#c0392b', mat(0, y, 0, 0, 0, 0, 0.072, 0.06, 0.072));
    k.add(CYL, '#3a2a1c', mat(0, 0.55, 0, 0, 0, 0, 0.09, 0.02, 0.09));
    k.add(CONE, '#c0392b', mat(0, 0.66, 0, 0, 0, 0, 0.07, 0.08, 0.07));
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 8), glow);
    lamp.position.y = 0.6;
    g.add(lamp);
    g.userData.lamp = lamp;
  } else {
    k.add(HEMI, '#e2cf98', mat(0, -0.06, 0, 0, 0, 0, w, 0.16, w * 0.8), 0.05, r);
    k.add(HEMI, '#7fae4a', mat(0.04, 0.02, 0, 0, 0, 0, w * 0.55, 0.08, w * 0.45), 0.08, r);
  }
  if (variant === 'paradise') {
    // a sandy cove, a long jetty out over the water, palms, and fish jumping in the bay
    palm(k, r, -w * 0.3, -w * 0.15);
    palm(k, r, -w * 0.05, w * 0.3);
    const jx = w * 0.55;
    for (let i = 0; i < 6; i++)
      k.add(BOX, i % 2 ? '#8a6a44' : '#9a7650', mat(jx + i * 0.06, 0.06, 0, 0, 0, 0, 0.058, 0.012, 0.11));
    for (let i = 0; i < 4; i++)
      for (const z of [-0.05, 0.05])
        k.add(CYL, '#5a3a22', mat(jx + i * 0.11, 0.02, z, 0, 0, 0, 0.01, 0.12, 0.01));
    // Jimbob (D75), see jimbob.ts
    const jim = createJimbob(material);
    jim.group.position.set(jx + 0.3, 0.066, 0);
    g.add(jim.group);
    g.userData.jimbob = jim;
    // the dedication, on a little post at the land end of his jetty (D75)
    const note = dedicationNote();
    note.position.set(jx - 0.08, 0.05, -0.14);
    note.rotation.y = 0.35;
    g.add(note);
    // a fish that jumps in the bay now and then
    const fish = makeFish(0.07);
    fish.position.set(jx + 0.45, -0.05, 0.18);
    g.add(fish);
    g.userData.fish = fish;
  }
  if (variant === 'fishers') {
    // A fisher's hut on stilts out over the water (owner 2026-12-01: the old shack didn't read): plank walls,
    // a peaked roof, a door with a lantern, windows, a walkway back to the beach, a ladder, and a boat tied up.
    const hx = w * 1.02;
    const wood = '#8a6a44';
    const dark = '#5a3a22';
    const wall = '#a57a4c';
    const deckY = 0.12;
    for (const dx of [-0.11, 0, 0.11])
      for (const dz of [-0.09, 0.09]) k.add(CYL, dark, mat(hx + dx, 0.02, dz, 0, 0, 0, 0.011, 0.2, 0.011)); // stilts into the water
    k.add(BOX, wood, mat(hx, deckY, 0, 0, 0, 0, 0.27, 0.014, 0.22)); // deck
    for (let i = 0; i < 5; i++)
      k.add(BOX, '#7a5c3a', mat(hx - 0.11 + i * 0.055, deckY + 0.0075, 0, 0, 0, 0, 0.003, 0.002, 0.22));
    // the hut: walls with plank lines, so it reads as wood from far off
    const wy = deckY + 0.062;
    k.add(BOX, wall, mat(hx - 0.02, wy, 0, 0, 0, 0, 0.17, 0.11, 0.15), 0.03, r);
    for (let i = 0; i < 4; i++) {
      const y = deckY + 0.02 + i * 0.027;
      k.add(BOX, '#8d6640', mat(hx - 0.02, y, 0.0755, 0, 0, 0, 0.17, 0.003, 0.002));
      k.add(BOX, '#8d6640', mat(hx - 0.02, y, -0.0755, 0, 0, 0, 0.17, 0.003, 0.002));
      k.add(BOX, '#8d6640', mat(hx + 0.0655, y, 0, 0, 0, 0, 0.002, 0.003, 0.15));
    }
    // door facing the open sea, a warm lantern beside it, and a window each side
    k.add(BOX, dark, mat(hx + 0.066, deckY + 0.045, 0.02, 0, 0, 0, 0.004, 0.075, 0.042));
    k.add(BOX, '#d4a73a', mat(hx + 0.069, deckY + 0.045, 0.035, 0, 0, 0, 0.003, 0.006, 0.006)); // handle
    for (const z of [1, -1]) {
      k.add(BOX, '#efe2c4', mat(hx - 0.03, deckY + 0.075, z * 0.076, 0, 0, 0, 0.05, 0.042, 0.003)); // frame
      k.add(BOX, '#2c4a5a', mat(hx - 0.03, deckY + 0.075, z * 0.0772, 0, 0, 0, 0.04, 0.032, 0.002)); // glass
    }
    // peaked roof: two panels meeting at a ridge, gable ends filled, with an overhang
    const top = wy + 0.055;
    const rise = 0.06;
    const half = 0.097;
    const slope = Math.atan2(rise, half);
    const len = Math.hypot(rise, half) + 0.01;
    for (const z of [1, -1])
      k.add(
        BOX,
        '#8e3b2a',
        mat(hx - 0.02, top + rise / 2 + 0.006, (z * half) / 2, z * slope, 0, 0, 0.21, 0.012, len),
        0.04,
        r,
      );
    k.add(BOX, wall, mat(hx - 0.02, top, 0, Math.PI / 4, 0, 0, 0.168, rise * Math.SQRT2, rise * Math.SQRT2));
    k.add(BOX, '#6e2c20', mat(hx - 0.02, top + rise + 0.008, 0, 0, 0, 0, 0.215, 0.01, 0.012)); // ridge
    // a barrel and a crate on the deck
    k.add(CYL, '#7a4f2c', mat(hx + 0.1, deckY + 0.028, -0.075, 0, 0, 0, 0.022, 0.042, 0.022));
    k.add(BOX, '#9a7650', mat(hx + 0.1, deckY + 0.022, 0.08, 0, 0.4, 0, 0.04, 0.03, 0.035));
    // walkway back to the beach, on its own posts
    const from = w * 0.62;
    const to = hx - 0.135;
    k.add(BOX, wood, mat((from + to) / 2, deckY - 0.004, 0, 0, 0, 0, to - from, 0.012, 0.06));
    for (const x of [from + 0.03, (from + to) / 2])
      for (const z of [-0.03, 0.03]) k.add(CYL, dark, mat(x, 0.05, z, 0, 0, 0, 0.008, 0.14, 0.008));
    // a ladder down to the water and the boat tied beside it
    for (const z of [-0.025, 0.025])
      k.add(CYL, dark, mat(hx + 0.14, 0.06, -0.04 + z, 0, 0, 0.15, 0.005, 0.15, 0.005));
    for (let i = 0; i < 4; i++)
      k.add(
        CYL,
        dark,
        mat(hx + 0.137 + i * 0.006, 0.01 + i * 0.03, -0.04, Math.PI / 2, 0, 0, 0.004, 0.05, 0.004),
      );
    const row = mat(hx + 0.2, 0.0, -0.12, 0, 0.2, 0, 0.45, 0.6, 0.45);
    k.add(hullGeom(), '#6b4426', row, 0.06, r);
    k.add(deckGeom(0.03), '#8a6a44', row, 0.05, r); // inside the rowboat
    for (const x of [-0.08, 0.06])
      k.add(BOX, '#9a7650', row.clone().multiply(mat(x, 0.035, 0, 0, 0, 0, 0.03, 0.008, 0.15))); // thwarts
    k.add(CYL, '#c8b98a', mat(hx + 0.16, 0.04, -0.08, 0.9, 0, 0.4, 0.002, 0.1, 0.002)); // mooring rope
    // drying net strung between two poles on the beach
    const nx = -w * 0.2;
    const nz = w * 0.2;
    const na = 0.6;
    k.add(BOX, '#d8cfb8', mat(nx, 0.1, nz, 0, na, 0, 0.16, 0.08, 0.004));
    for (const side of [-1, 1])
      k.add(
        CYL,
        dark,
        mat(
          nx + side * 0.085 * Math.cos(na),
          0.08,
          nz - side * 0.085 * Math.sin(na),
          0,
          0,
          0,
          0.007,
          0.16,
          0.007,
        ),
      );
    palm(k, r, -w * 0.15, -w * 0.15);
    // the lantern glows (it uses the lighthouse lamp's glow)
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.012), glow);
    lantern.position.set(hx + 0.074, deckY + 0.09, -0.012);
    g.add(lantern);
  }
  if (variant === 'wreck') {
    // an old ship run aground, tilted, with a broken mast and a chest on the sand
    const wreck = mat(w * 0.7, -0.02, 0.05, 0.35, 0.8, 0.25, 1.4, 1.4, 1.4);
    k.add(hullGeom(), '#4f3420', wreck, 0.08, r);
    k.add(deckGeom(), '#6b5238', wreck, 0.1, r);
    k.add(CYL, '#4a3220', wreck.clone().multiply(mat(0.02, 0.13, 0, 0, 0, 0.5, 0.008, 0.2, 0.008)));
    k.add(BOX, '#d8ccae', wreck.clone().multiply(mat(0.06, 0.13, 0, 0, 0, 0.5, 0.01, 0.08, 0.12)), 0.08, r);
    k.add(BOX, '#7a4a2a', mat(-w * 0.15, 0.06, w * 0.05, 0, 0.4, 0, 0.08, 0.05, 0.055));
    k.add(BOX, '#d4a73a', mat(-w * 0.15, 0.09, w * 0.05, 0, 0.4, 0, 0.082, 0.012, 0.057));
    palm(k, r, -w * 0.3, -w * 0.2);
  }
  for (let i = 0; i < (variant === 'palms' ? 2 + Math.floor(r() * 2) : 0); i++) {
    // a leaning palm: trunk and a crown of drooping leaves
    const a = r() * 6.28;
    palm(k, r, Math.cos(a) * w * 0.3, Math.sin(a) * w * 0.25);
  }
  for (let i = 0; i < 3; i++) {
    const a = r() * 6.28;
    const s = 0.04 + r() * 0.05;
    k.add(
      roughen(DODECA, 0.3, r),
      '#8b9199',
      mat(Math.cos(a) * w * 0.8, 0.0, Math.sin(a) * w * 0.65, r(), r(), r(), s),
      0.12,
      r,
    );
  }
  const m = k.build(material);
  if (m) g.add(m);
  // a ring of surf around it
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(w * 0.95, w * 1.15, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#f3fbfa', transparent: true, opacity: 0.55, depthWrite: false }),
  );
  foam.scale.z = 0.8;
  foam.position.y = 0.035;
  g.add(foam);
  g.userData.foam = foam;
  return g;
}

export interface Seascape {
  group: THREE.Group;
  tick(t: number): void;
  /** The fisherman's click target (see fisherman()). */
  fisherPick: THREE.Object3D | null;
  /** Show a speech bubble over the fisherman for a moment. */
  fisherSays(text: string): void;
  /** A harbour trade at board port `port`: the nearest free ship sails in for the goods (shipNav.ts). */
  callShip(port: number): void;
}

/** Ships circle at radius between `inner` and `outer` around `centre`; islets sit further out. */
/** Where a ship ties up at a harbour, in the scene (beside the pier's end). */
export interface Mooring {
  port: number;
  x: number;
  z: number;
  /** Which way a ship lies when tied up there (rotation.y). */
  heading: number;
}

export function createSeascape(
  centre: THREE.Vector3,
  inner: number,
  seed: number,
  moorings: Mooring[] = [],
): Seascape {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  const r = rng(seed + 991);
  const shipR = rng(seed + 557);
  const sea: Sea = {
    island: inner,
    clear: 1.3,
    outMin: 1.5,
    outMax: 4.5,
    harbours: moorings.map((m) => {
      const dx = m.x - centre.x;
      const dz = m.z - centre.z;
      return { port: m.port, ang: Math.atan2(dz, dx), rad: Math.hypot(dx, dz), heading: m.heading };
    }),
  };
  const ships = ['#c0392b', '#2e6fd8', '#e0a030'].map((c, i) => {
    const { g: s, rig, cargo } = ship(c, seed + i * 31, material);
    // Ships were far too small next to the pieces (owner); now about two tiles long... well, one.
    s.scale.setScalar(2.4);
    group.add(s);
    r(); // two draws that used to set the old circling orbit: kept so the islets stay where they were
    r();
    return { s, rig, cargo, nav: newShip(sea, shipR), phase: r() * 6.28, lean: 0 };
  });
  const glow = new THREE.MeshStandardMaterial({
    color: '#ffe9a0',
    emissive: '#ffcc55',
    emissiveIntensity: 1.2,
  });
  const variants: Variant[] = ['lighthouse', 'fishers', 'wreck', 'palms'];
  const islets: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.28 + r() * 0.9;
    const d = inner + 5.2 + r() * 2.2;
    const g = islet(seed + 100 + i, i === 0 ? 'paradise' : variants[(i + seed) % 4]!, material, glow);
    g.scale.setScalar(1.8);
    g.position.set(centre.x + Math.cos(a) * d, 0, centre.z + Math.sin(a) * d);
    g.rotation.y = r() * 6.28;
    group.add(g);
    islets.push(g);
  }
  let last = 0;
  const jim = islets.map((g) => g.userData.jimbob as Jimbob | undefined).find(Boolean) ?? null;
  return {
    group,
    fisherPick: jim?.pick ?? null,
    fisherSays(text: string) {
      jim?.say(text);
    },
    callShip(port: number) {
      callShip(
        ships.map((x) => x.nav),
        sea,
        port,
      );
    },
    tick(t: number) {
      jim?.tick(t);
      const fish = islets[0]?.userData.fish as THREE.Object3D | undefined;
      if (fish) {
        const k = (t % 7) / 0.9; // a short arc every 7 seconds
        fish.visible = k < 1;
        fish.position.y = -0.02 + Math.sin(Math.min(1, k) * Math.PI) * 0.12;
        fish.rotation.z = (0.5 - Math.min(1, k)) * 2;
      }
      const dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      const wind = windAt(t);
      const navs = ships.map((x) => x.nav);
      const taken = (port: number) => navs.some((o) => o.target.harbour === port);
      for (const sh of ships) {
        const n = sh.nav;
        const push = Math.cos(wind.dir - n.heading);
        // faster in the gusts and with the wind behind, slower beating into it
        stepShip(n, sea, dt, 0.55 + 0.9 * wind.strength * (0.6 + 0.4 * push), shipR, taken);
      }
      // hulls are about 1.3 long at this scale: keep centres 1.5 apart so they never overlap
      keepApart(navs, sea, 1.5);
      for (const sh of ships) {
        const n = sh.nav;
        const { heel } = sh.rig.update(t, n.heading, n.speed * 0.12 * wind.strength);
        sh.cargo.visible = n.loaded;
        sh.s.position.set(
          centre.x + Math.cos(n.ang) * n.rad,
          0.02 + Math.sin(t * 1.6 + sh.phase) * 0.018,
          centre.z + Math.sin(n.ang) * n.rad,
        );
        // bow along the direction of travel; heel away from the wind and outward in a turn, a gentle roll and pitch
        // on the swell, and the bow lifting a touch with way on. Yaw first, so heel and pitch are about the ship's
        // own axes whichever way it faces (they used to tip about the world's axes: a ship heading north pitched
        // instead of heeling).
        sh.lean += (n.turn * n.speed * 0.35 - sh.lean) * Math.min(1, dt * 2.5);
        sh.s.rotation.order = 'YXZ';
        sh.s.rotation.set(
          (n.speed > 0 ? heel : 0) + sh.lean + Math.sin(t * 1.3 + sh.phase) * 0.04,
          n.heading,
          Math.sin(t * 1.1 + sh.phase * 2) * 0.035 + n.speed * 0.06,
        );
      }
      for (const [i, g] of islets.entries()) {
        const foam = g.userData.foam as THREE.Mesh;
        const k = 1 + Math.sin(t * 1.2 + i) * 0.06;
        foam.scale.set(k, 1, k * 0.8);
        (foam.material as THREE.MeshBasicMaterial).opacity = 0.4 + Math.sin(t * 1.2 + i) * 0.15;
        const lamp = g.userData.lamp as THREE.Mesh | undefined;
        if (lamp) lamp.scale.setScalar(1 + Math.max(0, Math.sin(t * 2)) * 0.35);
      }
    },
  };
}
