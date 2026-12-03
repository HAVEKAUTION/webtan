/**
 * Jimbob: in memory of the owner's good friend who loved fishing (D75). He is in every game, at the end of the
 * jetty on the fishing-paradise islet, always with the boys. Modelled as the owner remembers him (2026-12-01): a
 * short black buzz cut, a rough three-day growth, a brown t-shirt, black shorts with three white stripes down the
 * sides (no logo), a pack of cigarettes and a six-pack beside him. He reels in, casts, waits, and once in a while
 * lands a real fish into his bucket.
 * Every fifth click he says "egg".
 *
 * Local frame: he sits facing +x with his legs over the edge; the water surface is at y = WATER.
 */
import * as THREE from 'three';
import { Kit, mat } from './kit';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 7);
const SPHERE = new THREE.SphereGeometry(1, 10, 8);
const HEMI = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);

/** Water level relative to where he sits. */
export const WATER = -0.06;
const ROD_LEN = 0.28;
const REST = -0.95; // rod angle from upright, leaning out over the water
const CYCLE = 26; // seconds between casts
const PIVOT = new THREE.Vector3(0.035, 0.09, 0.03);
/** His bucket, on the jetty beside him; a caught fish drops in here. */
const BUCKET_AT = new THREE.Vector3(-0.045, 0, -0.032);

function body(material: THREE.Material): THREE.Mesh | null {
  const k = new Kit();
  const skin = '#e0b08a';
  const shorts = '#16161a';
  const shirt = '#6e4a2c';
  const white = '#f2f2f2';
  k.add(BOX, shorts, mat(0, 0.035, 0, 0, 0, 0, 0.05, 0.032, 0.064)); // seat
  for (const z of [-0.017, 0.017]) {
    // black shorts to the knee, three white stripes down the outside; bare shins over the edge; dark slides
    k.add(BOX, shorts, mat(0.033, 0.032, z, 0, 0, 0, 0.046, 0.026, 0.026)); // thigh
    const side = z > 0 ? 0.0132 : -0.0132;
    for (const dy of [-0.006, 0, 0.006])
      k.add(BOX, white, mat(0.033, 0.032 + dy, z + side, 0, 0, 0, 0.044, 0.0018, 0.0012));
    k.add(BOX, skin, mat(0.058, -0.006, z, 0, 0, 0, 0.018, 0.056, 0.018)); // shin
    k.add(BOX, '#232326', mat(0.064, -0.038, z, 0, 0, 0, 0.032, 0.008, 0.022)); // slide
  }
  // brown t-shirt and sleeves, arms out to the rod
  k.add(BOX, shirt, mat(-0.004, 0.086, 0, 0, 0, -0.1, 0.042, 0.07, 0.066));
  k.add(BOX, shirt, mat(-0.002, 0.11, 0.038, 0, 0, -0.1, 0.022, 0.022, 0.016)); // sleeve
  k.add(BOX, shirt, mat(-0.002, 0.11, -0.038, 0, 0, -0.1, 0.022, 0.022, 0.016));
  k.add(BOX, skin, mat(0.02, 0.092, 0.036, 0, 0, -0.9, 0.05, 0.013, 0.013)); // forearms to the rod
  k.add(BOX, skin, mat(0.02, 0.092, -0.02, 0.5, 0, -0.9, 0.05, 0.013, 0.013));
  // head: face, three-day growth on the jaw, a short black buzz cut (below)
  k.add(SPHERE, skin, mat(0.002, 0.142, 0, 0, 0, 0, 0.024, 0.025, 0.023));
  k.add(SPHERE, '#4a3c33', mat(0.008, 0.132, 0, 0, 0, 0, 0.0205, 0.013, 0.0205)); // stubble
  k.add(SPHERE, skin, mat(0.016, 0.142, 0, 0, 0, 0, 0.012, 0.012, 0.012)); // nose/cheeks over the stubble line
  // a military buzz cut (owner 2026-12-05: the old one read as a receding hairline): a thin cap hugging the whole
  // scalp, tipped so the hairline sits low and straight across the forehead and runs down to the ears and nape
  k.add(HEMI, '#2b2420', mat(0.0018, 0.1435, 0, 0, 0, 0.55, 0.0247, 0.0257, 0.0237));
  // on the jetty behind him: cigarettes (plain, no brand), a six-pack, his bucket and tackle box
  k.add(BOX, '#f1ede4', mat(-0.034, 0.0065, 0.032, 0, 0.5, 0, 0.026, 0.012, 0.016));
  k.add(BOX, '#8a2a22', mat(-0.034, 0.0128, 0.032, 0, 0.5, 0, 0.0262, 0.002, 0.0162));
  k.add(BOX, '#8a6a44', mat(-0.075, 0.004, 0.024, 0, 0, 0, 0.044, 0.008, 0.03)); // six-pack carrier
  for (let i = 0; i < 3; i++)
    for (const dz of [-0.0072, 0.0072]) {
      const x = -0.09 + i * 0.0145;
      // red cans with a white band, as his West End (owner 2026-12-02); no lettering or logo
      k.add(CYL, '#b3202a', mat(x, 0.012, 0.024 + dz, 0, 0, 0, 0.0065, 0.02, 0.0065)); // can
      k.add(CYL, '#f2efe8', mat(x, 0.013, 0.024 + dz, 0, 0, 0, 0.0067, 0.004, 0.0067)); // band
      k.add(CYL, '#c9ced4', mat(x, 0.0222, 0.024 + dz, 0, 0, 0, 0.0058, 0.0012, 0.0058)); // lid
    }
  k.add(CYL, '#8a8f96', mat(BUCKET_AT.x, 0.02, BUCKET_AT.z, 0, 0, 0, 0.019, 0.04, 0.019)); // bucket
  k.add(CYL, '#2c4a5a', mat(BUCKET_AT.x, 0.039, BUCKET_AT.z, 0, 0, 0, 0.016, 0.002, 0.016)); // water in it
  k.add(BOX, '#2f6b3a', mat(-0.12, 0.016, -0.018, 0, 0.3, 0, 0.045, 0.03, 0.032)); // tackle box
  return k.build(material);
}

/** A real fish (owner: "a proper fish"): a body with a darker back, a forked tail and fins. Nose along +x. */
export function makeFish(length = 0.045): THREE.Group {
  const g = new THREE.Group();
  const belly = new THREE.MeshStandardMaterial({ color: '#c9d6dc', metalness: 0.45, roughness: 0.35 });
  const back = new THREE.MeshStandardMaterial({ color: '#4d6f63', metalness: 0.3, roughness: 0.45 });
  const fin = new THREE.MeshStandardMaterial({ color: '#7c8f86', side: THREE.DoubleSide });
  const L = length;
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), belly);
  body.scale.set(L * 0.42, L * 0.17, L * 0.11);
  g.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), back);
  top.scale.set(L * 0.41, L * 0.16, L * 0.112);
  top.position.y = L * 0.012;
  g.add(top);
  const tri = (pts: number[]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, fin);
  };
  // forked tail
  g.add(tri([-L * 0.36, 0, 0, -L * 0.6, L * 0.17, 0, -L * 0.5, 0, 0]));
  g.add(tri([-L * 0.36, 0, 0, -L * 0.5, 0, 0, -L * 0.6, -L * 0.17, 0]));
  // dorsal and belly fins
  g.add(tri([L * 0.08, L * 0.15, 0, -L * 0.14, L * 0.15, 0, -L * 0.06, L * 0.27, 0]));
  g.add(tri([-L * 0.04, -L * 0.14, 0, -L * 0.16, -L * 0.13, 0, -L * 0.12, -L * 0.22, 0]));
  // eyes
  const eye = new THREE.MeshStandardMaterial({ color: '#111' });
  for (const z of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(L * 0.03, 6, 4), eye);
    e.position.set(L * 0.3, L * 0.035, z * L * 0.085);
    g.add(e);
  }
  return g;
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
  x.font = 'bold 56px Fraunces, Georgia, serif';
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
  const fish = makeFish(0.05);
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
  const BUCKET = new THREE.Vector3(BUCKET_AT.x, 0.06, BUCKET_AT.z);
  const hang = new THREE.Vector3();
  const under = new THREE.Vector3();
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
      // One cycle (owner 2026-12-01: "his cast is broken"): the float hangs under the rod tip, he swings back and
      // casts, it lands and floats, then he reels it in across the water and lifts it to hang again. One cycle
      // in four a fish bites: the rod jerks up, the fish comes out of the water on the line and into the bucket.
      // Nothing ever jumps from one place to another.
      const cycle = Math.floor(t / CYCLE);
      const p = t - cycle * CYCLE;
      const catching = cycle % 4 === 3;
      const next = spot(cycle);
      const reel = catching ? 14.6 : 21; // when he starts bringing it in
      const LIFT = 2.4; // seconds dragging it across the water, then a second lifting it out

      // rod angle: cast (swing back, whip forward), rest with small twitches, raised while reeling and holding
      let angle = REST + Math.sin(t * 1.7) * 0.03;
      if (p < 1.4)
        angle = REST + smooth(0, 0.5, p) * 1.25 - smooth(0.5, 0.75, p) * 1.45 + smooth(0.75, 1.4, p) * 0.2;
      else
        angle +=
          smooth(reel, reel + (catching ? 0.4 : 1.5), p) * 0.5 - smooth(CYCLE - 1.4, CYCLE - 0.1, p) * 0.5;
      rod.rotation.z = angle;
      tip.set(PIVOT.x - Math.sin(angle) * ROD_LEN, PIVOT.y + Math.cos(angle) * ROD_LEN, PIVOT.z);
      hang.set(tip.x + Math.sin(t * 2.1) * 0.006, tip.y - 0.06, tip.z);
      under.set(tip.x - 0.03, WATER + 0.006, tip.z);

      if (p < 0.75) {
        // hanging from the tip while he swings back and forward
        bobber.position.copy(hang);
      } else if (p < 1.6) {
        // released: flies out on an arc and lands
        const k = smooth(0.75, 1.6, p);
        bobber.position.lerpVectors(hang, next, k);
        bobber.position.y += Math.sin(k * Math.PI) * 0.12;
      } else if (p < reel) {
        // floating, bobbing; a bite pulls it under a few times
        bobber.position.copy(next);
        bobber.position.y += Math.sin(t * 2.3) * 0.004;
        if (catching && p > 13.6) bobber.position.y -= Math.abs(Math.sin((p - 13.6) * 9)) * 0.012;
      } else if (p < reel + LIFT) {
        // reeled in across the water toward him
        bobber.position.lerpVectors(next, under, smooth(reel, reel + LIFT, p));
        bobber.position.y += Math.sin(t * 6) * 0.002;
      } else {
        // lifted out, then hangs from the tip until the next cast
        bobber.position.lerpVectors(under, hang, smooth(reel + LIFT, reel + LIFT + 1, p));
      }

      // the catch: hooked under the float, out of the water, wriggling, then into the bucket
      const inBucket = reel + LIFT + 2.6;
      fish.visible = catching && p > reel + 0.2 && p < inBucket + 0.9;
      if (fish.visible) {
        fish.position.copy(bobber.position);
        fish.position.y -= 0.03;
        fish.rotation.set(0, 0, -Math.PI / 2 + Math.sin(t * 16) * 0.35); // nose up on the hook
        if (p > inBucket) {
          const k = smooth(inBucket, inBucket + 0.8, p);
          fish.position.lerp(BUCKET, k);
          // round his side (the bucket is behind him), not through him
          fish.position.z -= Math.sin(k * Math.PI) * 0.09;
          fish.position.y += Math.sin(k * Math.PI) * 0.03 - k * 0.02;
        }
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
  x.font = 'italic 600 72px Fraunces, Georgia, serif';
  x.fillText('For Jimbob', 384, 120);
  x.font = 'italic 600 58px Fraunces, Georgia, serif';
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
  // small on purpose (owner 2026-12-02): readable only at the closest zoom
  card.scale.set(0.09, 0.06, 1);
  card.position.set(0, 0.115, 0);
  g.add(card);
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.9 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.09, 0.009), wood);
  post.position.y = 0.045;
  g.add(post);
  return g;
}
