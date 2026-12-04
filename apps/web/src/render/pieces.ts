/**
 * Player pieces, robber, number tokens and harbour signs (ART_DIRECTION.md "Pieces", "Number tokens", "Ports").
 * Pieces get a dark inverted-hull outline so they read at a distance on any terrain.
 */
import * as THREE from 'three';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PortType, Resource } from '@webtan/engine';
import { ResourceIcon } from '../ui/icons';
import { THEME } from '../ui/theme';

const OUTLINE = new THREE.MeshBasicMaterial({ color: THEME.pieces.outline, side: THREE.BackSide });

function withOutline(mesh: THREE.Mesh, k = 1.07): THREE.Group {
  const g = new THREE.Group();
  const o = new THREE.Mesh(mesh.geometry, OUTLINE);
  o.position.copy(mesh.position);
  o.rotation.copy(mesh.rotation);
  o.scale.copy(mesh.scale).multiplyScalar(k);
  g.add(o, mesh);
  mesh.castShadow = true;
  return g;
}

const materials = new Map<string, THREE.MeshStandardMaterial>();
function paint(color: string, shade = 1): THREE.MeshStandardMaterial {
  const key = `${color}:${shade}`;
  let m = materials.get(key);
  if (!m) {
    const c = new THREE.Color(color).multiplyScalar(shade);
    m = new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.55, metalness: 0.05 });
    materials.set(key, m);
  }
  return m;
}

/**
 * How far a player piece's outline reaches out (D231, visual review F): pale colours (White, Yellow, Lime) faded
 * into grey Mountains and pale Fields, so they get a wider dark rim than the strong colours.
 */
function rim(color: string, k = 1.07): number {
  const c = new THREE.Color(color);
  const light = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return light > 0.5 ? k + 0.07 : k;
}

/** A triangular-prism roof: width w (across the gable), height h, length l. */
function roofGeom(w: number, h: number, l: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false });
  g.translate(0, 0, -l / 2);
  return g;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);

function part(
  geom: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
) {
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

export function settlementMesh(color: string): THREE.Group {
  const g = new THREE.Group();
  g.add(withOutline(part(BOX, paint(color), 0, 0.06, 0, 0.15, 0.12, 0.13), rim(color)));
  g.add(withOutline(part(roofGeom(0.19, 0.1, 0.16), paint(color, 0.72), 0, 0.12, 0), rim(color)));
  g.add(withOutline(part(BOX, paint(color, 0.6), 0.045, 0.2, 0.03, 0.03, 0.07, 0.03), rim(color)));
  return g;
}

export function cityMesh(color: string): THREE.Group {
  const g = new THREE.Group();
  g.add(withOutline(part(BOX, paint(color), 0.05, 0.065, 0, 0.2, 0.13, 0.15), rim(color)));
  g.add(withOutline(part(roofGeom(0.24, 0.1, 0.17), paint(color, 0.72), 0.05, 0.13, 0), rim(color)));
  g.add(withOutline(part(BOX, paint(color), -0.08, 0.13, 0, 0.1, 0.26, 0.1), rim(color)));
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.12, 4), paint(color, 0.72));
  spire.position.set(-0.08, 0.32, 0);
  spire.rotation.y = Math.PI / 4;
  g.add(withOutline(spire, rim(color)));
  return g;
}

export function roadMesh(color: string, length: number): THREE.Group {
  // thicker than before (board visual pass, D230): a road should read as a player's colour from the home view
  return withOutline(part(BOX, paint(color), 0, 0.055, 0, length, 0.1, 0.19), rim(color, 1.1));
}

/**
 * The robber: a hooded bandit (owner 2026-12-05: "more than a simple black pawn"), still standing on a round piece
 * plinth so it reads as a game piece. A flared cloak with a belt and brass buckle, a deep hood with a dark face and
 * two glowing eyes over a red mask, a loot sack slung on its back and a little dagger at the hip. Same footprint and
 * height as the old pawn (about 0.11 across, 0.42 tall); faces +z.
 */
export function robberMesh(): THREE.Group {
  const B = THEME.pieces.bandit;
  const g = new THREE.Group();
  const v = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));
  const lathe = (pts: number[][], color: string, seg = 14) =>
    new THREE.Mesh(new THREE.LatheGeometry(v(pts), seg), paint(color));
  // plinth
  g.add(
    withOutline(
      lathe(
        [
          [0, 0],
          [0.11, 0],
          [0.11, 0.025],
          [0.095, 0.035],
          [0, 0.035],
        ],
        B.plinth,
      ),
      1.05,
    ),
  );
  // cloak: wide at the hem, narrowing to the shoulders
  const cloak = lathe(
    [
      [0, 0.035],
      [0.088, 0.035],
      [0.08, 0.09],
      [0.066, 0.18],
      [0.062, 0.24],
      [0.07, 0.27],
      [0.05, 0.3],
      [0, 0.3],
    ],
    B.cloak,
    12,
  );
  g.add(withOutline(cloak, 1.05));
  // belt and buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.0655, 0.067, 0.016, 12), paint(B.belt));
  belt.position.y = 0.19;
  g.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.008), paint(B.buckle));
  buckle.position.set(0, 0.19, 0.067);
  g.add(buckle);
  // dagger at the hip: a little hilt and blade
  const dagger = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.008), paint(B.belt));
  hilt.position.y = 0.013;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.008), paint(B.buckle));
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.05, 4), paint(B.blade));
  blade.position.y = -0.027;
  blade.rotation.x = Math.PI;
  dagger.add(hilt, guard, blade);
  dagger.position.set(0.064, 0.17, 0.02);
  dagger.rotation.z = 0.35;
  g.add(dagger);
  // hood: a deep, slightly pointed hood, a dark opening for the face
  const hood = lathe(
    [
      [0, 0.27],
      [0.05, 0.275],
      [0.058, 0.31],
      [0.055, 0.35],
      [0.04, 0.385],
      [0.018, 0.41],
      [0, 0.42],
    ],
    B.hood,
    12,
  );
  g.add(withOutline(hood, 1.06));
  const face = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), paint(B.shadow));
  face.scale.set(0.034, 0.036, 0.02);
  face.position.set(0, 0.333, 0.038);
  g.add(face);
  const mask = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    paint(B.mask),
  );
  mask.scale.set(0.033, 0.022, 0.02);
  mask.position.set(0, 0.326, 0.041);
  g.add(mask);
  const glow = new THREE.MeshStandardMaterial({ color: B.eyes, emissive: B.eyes, emissiveIntensity: 1.4 });
  for (const x of [-0.013, 0.013]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), glow);
    eye.scale.set(1.25, 0.7, 0.6);
    eye.position.set(x, 0.338, 0.054);
    g.add(eye);
  }
  // the hood's rim stands proud of the face, so the face sits back in shadow
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 6, 16), paint(B.hood));
  rim.scale.set(1, 1.1, 1);
  rim.position.set(0, 0.333, 0.05);
  g.add(rim);
  // loot sack slung over the shoulder, tied at the neck, with its rope across the chest
  const sack = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), paint(B.sack));
  sack.scale.set(0.048, 0.055, 0.042);
  sack.position.set(-0.03, 0.25, -0.06);
  sack.rotation.z = 0.3;
  g.add(withOutline(sack, 1.08));
  const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.02, 8), paint(B.rope));
  tie.position.set(-0.012, 0.3, -0.05);
  tie.rotation.z = 0.3;
  g.add(tie);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0045, 5, 20), paint(B.rope));
  strap.position.set(0, 0.235, 0);
  strap.rotation.set(Math.PI / 2 - 0.15, 0.5, 0);
  g.add(strap);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

// ---------------------------------------------------------------- textures

function canvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')!];
}

/** Small local xorshift (token grain only). */
function rngLocal(seed: number) {
  let x = seed | 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 100000) / 100000;
  };
}

function pipCount(n: number) {
  return 6 - Math.abs(7 - n);
}

/** A number token: a cream disc with the number (red for 6 and 8) and probability dots. */
export function tokenMesh(n: number): THREE.Group {
  // Drawn at 512px so the number stays crisp when zoomed in; the number and pips are embossed (a light edge
  // above-left, a shadow below-right) so they read as raised out of the token (owner 2026-11-30).
  const [c, ctx] = canvas(512);
  const g = ctx.createRadialGradient(220, 200, 40, 256, 256, 256);
  g.addColorStop(0, THEME.pieces.token.light);
  g.addColorStop(1, THEME.pieces.token.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.fill();
  // a fine paper grain
  const grain = rngLocal(n * 97 + 5);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = grain() < 0.5 ? '#0000000b' : '#ffffff18';
    ctx.fillRect(grain() * 512, grain() * 512, 2, 2);
  }
  ctx.strokeStyle = THEME.pieces.token.ring;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 226, 0, Math.PI * 2);
  ctx.stroke();
  const red = n === 6 || n === 8;
  const ink = red ? THEME.pieces.token.hot : THEME.pieces.token.ink;
  const p = pipCount(n);
  ctx.font = `bold ${190 + p * 12}px Fraunces, Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const emboss = (draw: (dx: number, dy: number) => void) => {
    ctx.fillStyle = '#ffffffd0';
    draw(-4, -4);
    ctx.fillStyle = '#00000066';
    draw(5, 6);
    ctx.fillStyle = ink;
    draw(0, 0);
  };
  emboss((dx, dy) => ctx.fillText(String(n), 256 + dx, 222 + dy));
  const pips = (dx: number, dy: number) => {
    for (let i = 0; i < p; i++) {
      ctx.beginPath();
      ctx.arc(256 + (i - (p - 1) / 2) * 38 + dx, 392 + dy, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  emboss(pips);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // The face is a separate disc so the picture sits upright (a cylinder's cap maps its texture sideways).
  const m = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.3, 0.045, 40),
    new THREE.MeshStandardMaterial({ color: THEME.pieces.tokenBase, roughness: 0.7 }),
  );
  body.castShadow = true;
  body.receiveShadow = true;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.285, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }),
  );
  face.position.y = 0.0235;
  face.receiveShadow = true;
  m.add(body, face);
  return m;
}

const iconCache = new Map<Resource, Promise<HTMLImageElement>>();
function iconImage(r: Resource): Promise<HTMLImageElement> {
  let p = iconCache.get(r);
  if (!p) {
    const svg = renderToStaticMarkup(createElement(ResourceIcon, { resource: r, size: 128 }));
    const withNs = svg.includes('xmlns')
      ? svg
      : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
    });
    iconCache.set(r, p);
  }
  return p;
}

/** A round harbour sign on a post: "3:1" or the resource picture with "2:1". */
export function portSign(type: PortType): THREE.Group {
  const [c, ctx] = canvas();
  const draw = (img?: HTMLImageElement) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = THEME.pieces.sign.paper;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = THEME.pieces.sign.rim;
    ctx.stroke();
    ctx.fillStyle = THEME.pieces.sign.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (type === 'any') {
      ctx.font = 'bold 92px Fraunces, Georgia, serif';
      ctx.fillText('3:1', 128, 132);
    } else {
      if (img) ctx.drawImage(img, 68, 26, 120, 120);
      ctx.font = 'bold 64px Fraunces, Georgia, serif';
      ctx.fillText('2:1', 128, 190);
    }
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (type !== 'any') {
    void iconImage(type).then((img) => {
      draw(img);
      tex.needsUpdate = true;
    });
  }
  const g = new THREE.Group();
  // The post stops below the board (owner: it used to run up through the "3:1"); a small fork holds the board.
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.027, 0.5, 6),
    paint(THEME.pieces.dock.post),
  );
  post.position.y = -0.03;
  post.castShadow = true;
  // An upright board; the scene turns the whole sign to face the camera so it is always readable.
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.03, 32).rotateX(Math.PI / 2),
    paint(THEME.pieces.dock.board),
  );
  disc.castShadow = true;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.205, 32),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }),
  );
  face.position.set(0, 0, 0.016);
  // The head tilts back toward the camera (the scene sets its x rotation), the post stays upright.
  const head = new THREE.Group();
  head.position.y = 0.44;
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.05), paint(THEME.pieces.dock.post));
  fork.position.set(0, -0.215, -0.01);
  head.add(disc, face, fork);
  g.add(post, head);
  g.userData.head = head;
  g.userData.billboard = true;
  return g;
}

/** Wooden planks from the coast out to the sign. */
export function pier(from: THREE.Vector3, to: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  const len = from.distanceTo(to);
  const ang = Math.atan2(to.x - from.x, to.z - from.z);
  for (const side of [-1, 1]) {
    const plank = new THREE.Mesh(BOX, paint(THEME.pieces.dock.plank));
    plank.scale.set(0.07, 0.025, len);
    const off = new THREE.Vector3(Math.cos(ang) * 0.05 * side, 0, -Math.sin(ang) * 0.05 * side);
    plank.position.copy(from).lerp(to, 0.5).add(off);
    plank.rotation.y = ang;
    plank.castShadow = true;
    g.add(plank);
  }
  for (let t = 0.15; t <= 0.95; t += 0.4) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.5, 5),
      paint(THEME.pieces.dock.leg),
    );
    leg.position.copy(from).lerp(to, t);
    leg.position.y -= 0.24;
    g.add(leg);
  }
  return g;
}

// ---------------------------------------------------------------- highlights

export const HIGHLIGHT = new THREE.MeshBasicMaterial({
  color: THEME.highlight,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});
/** A quieter highlight: every hex the robber could move to (the one under the pointer uses HIGHLIGHT). */
export const RING_SOFT = new THREE.MeshBasicMaterial({
  color: THEME.highlight,
  transparent: true,
  opacity: 0.4,
  depthWrite: false,
});
export const PICK = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

export function ghostMaterial(color: string) {
  return new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false });
}
