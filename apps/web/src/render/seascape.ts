/**
 * Life on the open sea around the island (owner: "something to fill the max zoom-out"): little sailing ships
 * that circle the island and bob on the swell, and a few tiny islets with palms and rocks. Decoration only.
 */
import * as THREE from 'three';
import { Kit, mat, rng, roughen } from './kit';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7);
const CONE = new THREE.ConeGeometry(1, 1, 7);
const HEMI = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const DODECA = new THREE.DodecahedronGeometry(1, 0);
const SPHERE = new THREE.SphereGeometry(1, 8, 6);

function hullGeom(): THREE.BufferGeometry {
  // A boat outline seen from above, extruded downwards: pointed bow (+x), square stern.
  const s = new THREE.Shape();
  s.moveTo(-0.22, -0.07);
  s.lineTo(0.12, -0.075);
  s.quadraticCurveTo(0.26, -0.05, 0.3, 0);
  s.quadraticCurveTo(0.26, 0.05, 0.12, 0.075);
  s.lineTo(-0.22, 0.07);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false });
  g.rotateX(Math.PI / 2); // extrude goes down (-y)
  g.translate(0, 0.05, 0);
  return g;
}

function ship(color: string, seed: number, material: THREE.Material): THREE.Group {
  const r = rng(seed);
  const k = new Kit();
  k.add(hullGeom(), '#6b4426', mat(0, 0, 0), 0.06, r);
  k.add(BOX, '#a8774a', mat(0, 0.052, 0, 0, 0, 0, 0.4, 0.008, 0.13));
  k.add(BOX, color, mat(-0.12, 0.07, 0, 0, 0, 0, 0.12, 0.04, 0.12));
  k.add(CYL, '#4a3220', mat(0.02, 0.24, 0, 0, 0, 0, 0.008, 0.38, 0.008));
  // two square sails, slightly bellied, and a pennant
  k.add(BOX, '#f4ebd0', mat(0.02, 0.3, 0, 0, 0, 0, 0.012, 0.15, 0.2), 0.05, r);
  k.add(BOX, '#efe2c0', mat(0.02, 0.16, 0, 0, 0, 0, 0.012, 0.1, 0.24), 0.05, r);
  k.add(CONE, color, mat(0.02, 0.43, 0.03, Math.PI / 2, 0, 0, 0.015, 0.06, 0.015));
  const g = new THREE.Group();
  const m = k.build(material);
  if (m) g.add(m);
  return g;
}

type Variant = 'palms' | 'lighthouse' | 'fishers' | 'wreck' | 'paradise';

/**
 * In memory of a good friend of the owner who loved fishing: in every game he sits at the end of the jetty on
 * the fishing-paradise islet, rod out, always with the boys. Click him five times. (Owner request, 2026-11-30.)
 */
function fisherman(material: THREE.Material): THREE.Group {
  const k = new Kit();
  const skin = '#e0b08a';
  // sitting on the jetty edge, legs over the water, facing +x
  k.add(BOX, '#3b5a7a', mat(0, 0.035, 0, 0, 0, 0, 0.05, 0.03, 0.06)); // shorts
  for (const z of [-0.016, 0.016]) {
    k.add(BOX, '#3b5a7a', mat(0.035, 0.03, z, 0, 0, 0, 0.04, 0.022, 0.022));
    k.add(BOX, skin, mat(0.058, -0.005, z, 0, 0, 0, 0.018, 0.06, 0.018));
  }
  k.add(BOX, '#c8553d', mat(-0.004, 0.085, 0, 0, 0, -0.12, 0.04, 0.07, 0.065)); // shirt
  k.add(SPHERE, skin, mat(0.002, 0.14, 0, 0, 0, 0, 0.024));
  k.add(CYL, '#d9c58a', mat(0.002, 0.162, 0, 0, 0, 0, 0.04, 0.008, 0.04)); // hat brim
  k.add(CYL, '#d9c58a', mat(0.002, 0.172, 0, 0, 0, 0, 0.022, 0.02, 0.022));
  k.add(BOX, skin, mat(0.03, 0.09, 0.025, 0, 0, -0.9, 0.05, 0.014, 0.014)); // arm to the rod
  // rod and line
  k.add(CYL, '#5a3a22', mat(0.13, 0.15, 0.03, 0, 0, -0.95, 0.004, 0.26, 0.004));
  k.add(CYL, '#e8e8e8', mat(0.23, 0.11, 0.03, 0, 0, 0, 0.0012, 0.16, 0.0012));
  // tackle box and a bucket with the catch
  k.add(BOX, '#2f6b3a', mat(-0.06, 0.02, 0.06, 0, 0.3, 0, 0.05, 0.03, 0.035));
  k.add(CYL, '#8a8f96', mat(-0.05, 0.025, -0.06, 0, 0, 0, 0.022, 0.045, 0.022));
  k.add(BOX, '#9fb8c8', mat(-0.05, 0.052, -0.06, 0.4, 0, 0.3, 0.03, 0.008, 0.01));
  const g = new THREE.Group();
  const m = k.build(material);
  if (m) g.add(m);
  const bobber = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#e0452f' }),
  );
  bobber.position.set(0.23, 0.03, 0.03);
  g.add(bobber);
  g.userData.bobber = bobber;
  // an invisible, generous click target (he is small)
  const pick = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  pick.position.set(0.03, 0.09, 0);
  g.add(pick);
  g.userData.pick = pick;
  return g;
}

/** A little speech bubble sprite. */
function bubble(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fffaf0';
  x.strokeStyle = '#3a2a1c';
  x.lineWidth = 6;
  x.beginPath();
  x.roundRect(8, 8, 240, 84, 30);
  x.moveTo(110, 92);
  x.lineTo(128, 122);
  x.lineTo(146, 92);
  x.fill();
  x.stroke();
  x.fillStyle = '#3a2a1c';
  x.font = 'bold 56px Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 128, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
  sp.scale.set(0.5, 0.25, 1);
  sp.renderOrder = 10;
  return sp;
}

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
function islet(seed: number, variant: Variant, material: THREE.Material, glow: THREE.Material): THREE.Group {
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
    const f = fisherman(material);
    f.position.set(jx + 0.3, 0.066, 0);
    g.add(f);
    g.userData.fisher = f;
    // a fish that jumps in the bay now and then
    const fish = new THREE.Mesh(
      new THREE.SphereGeometry(1, 7, 5),
      new THREE.MeshStandardMaterial({ color: '#9fb8c8', metalness: 0.4, roughness: 0.4 }),
    );
    fish.scale.set(0.03, 0.012, 0.012);
    fish.position.set(jx + 0.45, -0.05, 0.18);
    g.add(fish);
    g.userData.fish = fish;
  }
  if (variant === 'fishers') {
    // a hut on stilts over the water, a jetty, a rowing boat and drying nets
    const hx = w * 0.85;
    for (const [dx, dz] of [
      [-0.08, -0.07],
      [0.08, -0.07],
      [-0.08, 0.07],
      [0.08, 0.07],
    ])
      k.add(CYL, '#5a3a22', mat(hx + dx!, 0.04, dz!, 0, 0, 0, 0.01, 0.16, 0.01));
    k.add(BOX, '#8a6a44', mat(hx, 0.12, 0, 0, 0, 0, 0.2, 0.015, 0.18));
    k.add(BOX, '#b08a5a', mat(hx, 0.19, 0, 0, 0, 0, 0.16, 0.12, 0.14), 0.05, r);
    k.add(BOX, '#7a4a2a', mat(hx, 0.27, 0, 0, 0, 0.5, 0.11, 0.015, 0.17));
    k.add(BOX, '#7a4a2a', mat(hx, 0.27, 0, 0, 0, -0.5, 0.11, 0.015, 0.17));
    k.add(BOX, '#8a6a44', mat(hx + 0.22, 0.1, 0, 0, 0, 0, 0.26, 0.012, 0.06));
    k.add(hullGeom(), '#6b4426', mat(hx + 0.26, 0.0, 0.12, 0, 0.3, 0, 0.45, 0.6, 0.45), 0.06, r);
    k.add(BOX, '#d8cfb8', mat(-w * 0.2, 0.09, w * 0.2, 0, 0.6, 0, 0.16, 0.1, 0.006));
    k.add(CYL, '#5a3a22', mat(-w * 0.2 - 0.07, 0.07, w * 0.2 - 0.05, 0, 0, 0, 0.008, 0.14, 0.008));
    palm(k, r, -w * 0.15, -w * 0.15);
  }
  if (variant === 'wreck') {
    // an old ship run aground, tilted, with a broken mast and a chest on the sand
    const wreck = mat(w * 0.7, -0.02, 0.05, 0.35, 0.8, 0.25, 1.4, 1.4, 1.4);
    k.add(hullGeom(), '#4f3420', wreck, 0.08, r);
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
}

/** Ships circle at radius between `inner` and `outer` around `centre`; islets sit further out. */
export function createSeascape(centre: THREE.Vector3, inner: number, seed: number): Seascape {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  const r = rng(seed + 991);
  const ships = ['#c0392b', '#2e6fd8', '#e0a030'].map((c, i) => {
    const s = ship(c, seed + i * 31, material);
    // Ships were far too small next to the pieces (owner); now about two tiles long... well, one.
    s.scale.setScalar(2.4);
    const orbit = inner + 1.5 + i * 1.2 + r() * 0.4;
    const speed = (0.025 + r() * 0.02) * (i % 2 ? -1 : 1);
    const phase = r() * 6.28;
    group.add(s);
    return { s, orbit, speed, phase };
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
  const fisher = islets.map((g) => g.userData.fisher as THREE.Group | undefined).find(Boolean) ?? null;
  let speech: { sprite: THREE.Sprite; until: number } | null = null;
  let clock = 0;
  return {
    group,
    fisherPick: (fisher?.userData.pick as THREE.Object3D | undefined) ?? null,
    fisherSays(text: string) {
      if (!fisher) return;
      if (speech) fisher.remove(speech.sprite);
      const sprite = bubble(text);
      sprite.position.set(0.02, 0.36, 0);
      fisher.add(sprite);
      speech = { sprite, until: clock + 2.5 };
    },
    tick(t: number) {
      clock = t;
      if (fisher) {
        const b = fisher.userData.bobber as THREE.Mesh;
        b.position.y = 0.03 + Math.sin(t * 2.2) * 0.008 - (Math.sin(t * 0.37) > 0.97 ? 0.02 : 0);
      }
      const fish = islets[0]?.userData.fish as THREE.Mesh | undefined;
      if (fish) {
        const k = (t % 7) / 0.9; // a short arc every 7 seconds
        fish.visible = k < 1;
        fish.position.y = -0.02 + Math.sin(Math.min(1, k) * Math.PI) * 0.12;
        fish.rotation.z = (0.5 - Math.min(1, k)) * 2;
      }
      if (speech && t > speech.until) {
        fisher?.remove(speech.sprite);
        speech = null;
      }
      for (const { s, orbit, speed, phase } of ships) {
        const a = phase + t * speed;
        s.position.set(
          centre.x + Math.cos(a) * orbit,
          0.02 + Math.sin(t * 1.6 + phase) * 0.018,
          centre.z + Math.sin(a) * orbit,
        );
        // bow points along the direction of travel; a gentle roll and pitch on the swell
        s.rotation.set(
          Math.sin(t * 1.3 + phase) * 0.06,
          -a - (speed > 0 ? Math.PI / 2 : -Math.PI / 2),
          Math.sin(t * 1.1 + phase * 2) * 0.05,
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
