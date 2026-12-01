/**
 * Jimbob: in memory of the owner's good friend who loved fishing (D75). He is in every game, at the end of the
 * jetty on the fishing-paradise islet, always with the boys. Modelled as the owner remembers him: a rough
 * three-day growth, black track pants with white stripes down the sides, a brown-ish t-shirt, a small pack of
 * cigarettes beside him. He casts now and then, and once in a while lands a fish into his bucket.
 * Every fifth click he says "egg".
 *
 * Local frame: he sits facing +x with his legs over the edge; the water surface is at y = WATER.
 */
import * as THREE from 'three';
import { Kit, mat } from './kit';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);

/** Water level relative to where he sits. */
export const WATER = -0.06;
const ROD_LEN = 0.28;
const REST = -0.95; // rod angle from upright, leaning out over the water
const CYCLE = 26; // seconds between casts
const PIVOT = new THREE.Vector3(0.035, 0.09, 0.03);

function body(material: THREE.Material): THREE.Mesh | null {
  const k = new Kit();
  const skin = '#e0b08a';
  const pants = '#16161a';
  const shirt = '#7d5a3c';
  // legs: black track pants over the edge, white side stripes, then bare ankles and shoes
  k.add(BOX, pants, mat(0, 0.035, 0, 0, 0, 0, 0.05, 0.032, 0.064)); // seat
  for (const z of [-0.017, 0.017]) {
    k.add(BOX, pants, mat(0.035, 0.032, z, 0, 0, 0, 0.042, 0.024, 0.024)); // thigh
    k.add(BOX, pants, mat(0.058, -0.008, z, 0, 0, 0, 0.022, 0.062, 0.022)); // shin
    const side = z > 0 ? 0.0115 : -0.0115;
    for (const dy of [-0.004, 0, 0.004]) {
      k.add(BOX, '#f2f2f2', mat(0.058 + dy, -0.006, z + side, 0, 0, 0, 0.0016, 0.058, 0.002));
      k.add(BOX, '#f2f2f2', mat(0.035, 0.032 + dy, z + side, 0, 0, 0, 0.04, 0.0016, 0.002));
    }
    k.add(BOX, '#2a2a2a', mat(0.064, -0.044, z, 0, 0, 0, 0.034, 0.014, 0.026)); // shoe
  }
  // brown-ish t-shirt, arms
  k.add(BOX, shirt, mat(-0.004, 0.086, 0, 0, 0, -0.1, 0.042, 0.07, 0.066));
  k.add(BOX, shirt, mat(-0.002, 0.11, 0.038, 0, 0, -0.1, 0.022, 0.022, 0.016)); // sleeve
  k.add(BOX, shirt, mat(-0.002, 0.11, -0.038, 0, 0, -0.1, 0.022, 0.022, 0.016));
  k.add(BOX, skin, mat(0.02, 0.092, 0.036, 0, 0, -0.9, 0.05, 0.013, 0.013)); // forearms to the rod
  k.add(BOX, skin, mat(0.02, 0.092, -0.02, 0.5, 0, -0.9, 0.05, 0.013, 0.013));
  // head: face, three-day growth on the jaw, short dark hair
  k.add(SPHERE, skin, mat(0.002, 0.142, 0, 0, 0, 0, 0.024, 0.025, 0.023));
  k.add(SPHERE, '#5b4a3e', mat(0.008, 0.132, 0, 0, 0, 0, 0.02, 0.013, 0.02)); // stubble
  k.add(SPHERE, skin, mat(0.016, 0.142, 0, 0, 0, 0, 0.012, 0.012, 0.012)); // nose/cheeks over the stubble line
  k.add(SPHERE, '#3a2c22', mat(-0.004, 0.156, 0, 0, 0, 0, 0.023, 0.013, 0.023)); // hair
  // beside him: a small pack of cigarettes (plain, no brand), the tackle box and the bucket
  k.add(BOX, '#f1ede4', mat(-0.03, 0.006, 0.05, 0, 0.5, 0, 0.022, 0.01, 0.014));
  k.add(BOX, '#8a2a22', mat(-0.03, 0.0115, 0.05, 0, 0.5, 0, 0.0222, 0.002, 0.0142));
  k.add(BOX, '#2f6b3a', mat(-0.07, 0.016, 0.07, 0, 0.3, 0, 0.05, 0.03, 0.035));
  k.add(CYL, '#8a8f96', mat(-0.06, 0.022, -0.06, 0, 0, 0, 0.022, 0.045, 0.022));
  return k.build(material);
}

function bubbleSprite(text: string): THREE.Sprite {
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

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** A repeatable 0..1 value per cast, so each cast lands somewhere a little different. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Jimbob {
  group: THREE.Group;
  /** Invisible, generous click target (he is small). */
  pick: THREE.Object3D;
  tick(t: number): void;
  say(text: string): void;
}

export function createJimbob(material: THREE.Material): Jimbob {
  const group = new THREE.Group();
  const b = body(material);
  if (b) group.add(b);

  const rod = new THREE.Group();
  rod.position.copy(PIVOT);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0025, 0.005, ROD_LEN, 6),
    new THREE.MeshStandardMaterial({ color: '#5a3a22' }),
  );
  pole.position.y = ROD_LEN / 2;
  rod.add(pole);
  group.add(rod);

  const bobber = new THREE.Mesh(
    new THREE.SphereGeometry(0.011, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#e0452f' }),
  );
  group.add(bobber);
  const fish = new THREE.Mesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#a9c2d0', metalness: 0.4, roughness: 0.35 }),
  );
  fish.scale.set(0.022, 0.009, 0.009);
  fish.visible = false;
  group.add(fish);

  const N = 12;
  const linePos = new Float32Array(N * 3);
  const lineGeom = new THREE.BufferGeometry();
  lineGeom.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const line = new THREE.Line(
    lineGeom,
    new THREE.LineBasicMaterial({ color: '#f4f4f4', transparent: true, opacity: 0.8 }),
  );
  line.frustumCulled = false;
  group.add(line);

  const pick = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  pick.position.set(0.03, 0.09, 0);
  group.add(pick);

  const tip = new THREE.Vector3();
  const spot = (cycle: number) =>
    new THREE.Vector3(0.24 + hash(cycle) * 0.12, WATER + 0.006, -0.06 + hash(cycle + 7) * 0.14);
  const BUCKET = new THREE.Vector3(-0.06, 0.06, -0.06);
  let speech: { sprite: THREE.Sprite; until: number } | null = null;
  let now = 0;

  return {
    group,
    pick,
    say(text: string) {
      if (speech) group.remove(speech.sprite);
      const sprite = bubbleSprite(text);
      sprite.position.set(0.02, 0.36, 0);
      group.add(sprite);
      speech = { sprite, until: now + 2.5 };
    },
    tick(t: number) {
      now = t;
      const cycle = Math.floor(t / CYCLE);
      const p = t - cycle * CYCLE;
      const catching = cycle % 4 === 3; // roughly one cast in four ends with a fish
      const prev = spot(cycle - 1);
      const next = spot(cycle);

      // rod angle: cast (swing back, whip forward), rest with small twitches, lift when a fish bites
      let angle = REST + Math.sin(t * 1.7) * 0.03;
      if (p < 1.4)
        angle = REST + smooth(0, 0.5, p) * 1.25 - smooth(0.5, 0.75, p) * 1.45 + smooth(0.75, 1.4, p) * 0.2;
      if (catching) angle += smooth(14.6, 15.1, p) * 0.6 - smooth(18, 19, p) * 0.6;
      rod.rotation.z = angle;
      tip.set(PIVOT.x - Math.sin(angle) * ROD_LEN, PIVOT.y + Math.cos(angle) * ROD_LEN, PIVOT.z);

      // bobber: flies out on the cast, floats and bobs, dips when a fish bites
      if (p < 0.75) bobber.position.lerpVectors(prev, tip, smooth(0, 0.6, p));
      else if (p < 1.6) {
        const k = smooth(0.75, 1.6, p);
        bobber.position.lerpVectors(tip, next, k);
        bobber.position.y += Math.sin(k * Math.PI) * 0.12;
      } else {
        bobber.position.copy(next);
        bobber.position.y += Math.sin(t * 2.3) * 0.004;
        if (catching && p > 13.6 && p < 14.6) bobber.position.y -= Math.abs(Math.sin((p - 13.6) * 9)) * 0.012;
      }

      // the catch: a fish rides up the line and drops into the bucket
      fish.visible = catching && p > 14.8 && p < 18.2;
      if (fish.visible) {
        const k = smooth(14.8, 16.4, p);
        const k2 = smooth(16.6, 18, p);
        fish.position.lerpVectors(next, tip, k).lerp(BUCKET, k2);
        fish.rotation.z = Math.sin(t * 18) * 0.5;
        bobber.position.copy(fish.position);
      }

      // the line hangs from the tip to the bobber with a little sag
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        linePos[i * 3] = tip.x + (bobber.position.x - tip.x) * k;
        linePos[i * 3 + 1] = tip.y + (bobber.position.y - tip.y) * k - Math.sin(k * Math.PI) * 0.025;
        linePos[i * 3 + 2] = tip.z + (bobber.position.z - tip.z) * k;
      }
      lineGeom.attributes.position!.needsUpdate = true;

      if (speech && t > speech.until) {
        group.remove(speech.sprite);
        speech = null;
      }
    },
  };
}

/**
 * A little note pinned to a post by his jetty (owner 2026-12-01: the dedication belongs on his island, not in a
 * corner of the menu). Drawn large on a canvas so it stays sharp at the closest zoom.
 */
export function dedicationNote(): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const x = c.getContext('2d')!;
  // parchment with a darker edge
  x.fillStyle = '#f6ecd0';
  x.strokeStyle = '#8a6a44';
  x.lineWidth = 14;
  x.beginPath();
  x.roundRect(10, 10, 748, 492, 26);
  x.fill();
  x.stroke();
  x.fillStyle = '#3a2a1c';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = 'italic bold 72px Georgia, serif';
  x.fillText('For Jimbob', 384, 120);
  x.font = 'italic bold 58px Georgia, serif';
  x.fillText('gone fishing.', 384, 215);
  x.fillText('Always with the boys.', 384, 295);
  // a hand-drawn heart
  x.fillStyle = '#c0392b';
  x.beginPath();
  const hx = 384;
  const hy = 375;
  x.moveTo(hx, hy + 70);
  x.bezierCurveTo(hx - 90, hy + 10, hx - 60, hy - 50, hx, hy - 10);
  x.bezierCurveTo(hx + 60, hy - 50, hx + 90, hy + 10, hx, hy + 70);
  x.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // The card always turns to the camera (islets are turned at random, so a flat sign would often face away).
  const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  card.scale.set(0.2, 0.133, 1);
  card.position.set(0, 0.2, 0);
  g.add(card);
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.9 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.15, 0.014), wood);
  post.position.y = 0.075;
  g.add(post);
  return g;
}
