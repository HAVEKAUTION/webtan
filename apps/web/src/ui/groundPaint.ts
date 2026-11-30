/**
 * Painted tile ground, used by both boards (owner 2026-11-30: tiles should be landscapes edge to edge, like a
 * painted board tile, not a flat colour with models on it). Everything is procedural and seeded per hex, so a
 * board always looks the same and no outside art is used.
 *
 * Coordinates are tile units: the hex has corner radius 1, corners at -30° + 60°k, x right and y "down" (which is
 * world +z in 3D). `groundLayout` says where the main feature sits (pond, quarry pit, mine, field rows) so the 3D
 * models can be placed on the matching spot of the painting.
 */
import type { Terrain } from '@webtan/engine';

export interface GroundLayout {
  /** Main feature centre (tile units); kept clear of the number token in the middle and of the edges. */
  fx: number;
  fy: number;
  /** Direction for rows / dunes / wind, radians. */
  dir: number;
}

function rng(seed: number) {
  let x = (seed * 2654435761) >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

export function groundLayout(terrain: Terrain, hex: number): GroundLayout {
  const r = rng(hex * 97 + terrain.length * 13 + 5);
  // Avoid pointing straight at a corner (buildings sit there): aim between corners, i.e. at an edge midpoint ± 15°.
  const a = (Math.floor(r() * 6) * 60 + (r() - 0.5) * 30) * (Math.PI / 180);
  const d = terrain === 'mountains' ? 0.46 : 0.5;
  return { fx: Math.cos(a) * d, fy: Math.sin(a) * d, dir: r() * Math.PI };
}

type Ctx = CanvasRenderingContext2D;

function blob(c: Ctx, x: number, y: number, rx: number, ry: number, rot: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

function speckle(c: Ctx, r: () => number, n: number, colours: string[], min: number, max: number) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = colours[i % colours.length]!;
    const s = min + r() * (max - min);
    c.fillRect(r() * 2 - 1, r() * 2 - 1, s, s);
  }
}

/** An irregular closed loop around (x, y). */
function wobble(c: Ctx, r: () => number, x: number, y: number, rad: number, amount: number, sx = 1) {
  const n = 14;
  const k = Array.from({ length: n }, () => 1 + (r() - 0.5) * amount);
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const q = k[i % n]!;
    const px = x + Math.cos(a) * rad * q * sx;
    const py = y + Math.sin(a) * rad * q;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
}

function forest(c: Ctx, r: () => number) {
  c.fillStyle = '#35602c';
  c.fillRect(-1, -1, 2, 2);
  speckle(c, r, 500, ['#2b5124', '#3f6f33', '#4a7a3a'], 0.01, 0.03);
  // a winding track
  c.strokeStyle = '#7a6440';
  c.lineWidth = 0.05;
  c.beginPath();
  c.moveTo(-1, 0.2 * (r() - 0.5));
  c.bezierCurveTo(-0.4, 0.5 * (r() - 0.5), 0.3, 0.5 * (r() - 0.5), 1, 0.3 * (r() - 0.5));
  c.stroke();
  // canopy: shadowed clumps, lit from the upper left
  for (let i = 0; i < 170; i++) {
    const x = r() * 2.2 - 1.1;
    const y = r() * 2.2 - 1.1;
    const s = 0.05 + r() * 0.08;
    blob(c, x + s * 0.25, y + s * 0.3, s, s * 0.9, 0, '#1d3a1a99');
    blob(c, x, y, s, s * 0.9, 0, ['#2f6b2c', '#3b7a33', '#2a5e2a', '#4a8a3a'][i % 4]!);
    blob(c, x - s * 0.3, y - s * 0.3, s * 0.45, s * 0.4, 0, '#6fa64e88');
  }
}

function pasture(c: Ctx, r: () => number, L: GroundLayout) {
  c.fillStyle = '#7db446';
  c.fillRect(-1, -1, 2, 2);
  for (let i = 0; i < 26; i++)
    blob(
      c,
      r() * 2 - 1,
      r() * 2 - 1,
      0.12 + r() * 0.2,
      0.08 + r() * 0.12,
      r() * 3,
      i % 2 ? '#8cc252' : '#6ea43c',
    );
  // grass strokes
  c.lineWidth = 0.008;
  for (let i = 0; i < 900; i++) {
    const x = r() * 2 - 1;
    const y = r() * 2 - 1;
    c.strokeStyle = ['#5f9636', '#9ccc5e', '#6fa83e'][i % 3]!;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 0.02, y - 0.03);
    c.stroke();
  }
  speckle(c, r, 70, ['#fff6d8', '#f2d34a', '#e8a0c0'], 0.012, 0.018);
  // a pond with a muddy rim and a highlight
  const { fx, fy } = L;
  wobble(c, r, fx, fy, 0.2, 0.25, 1.3);
  c.fillStyle = '#6b5a36';
  c.fill();
  wobble(c, r, fx, fy, 0.17, 0.2, 1.3);
  const g = c.createRadialGradient(fx - 0.05, fy - 0.04, 0.02, fx, fy, 0.22);
  g.addColorStop(0, '#9fdcef');
  g.addColorStop(1, '#3f8fb5');
  c.fillStyle = g;
  c.fill();
  blob(c, fx - 0.06, fy - 0.05, 0.06, 0.015, -0.3, '#ffffffaa');
}

function fields(c: Ctx, r: () => number, L: GroundLayout) {
  c.fillStyle = '#b98d36';
  c.fillRect(-1, -1, 2, 2);
  c.save();
  c.rotate(L.dir);
  const tones = ['#e4b84c', '#d4a23c', '#ecc96a', '#c99232', '#a7b24c', '#dcae44'];
  const w = 0.62;
  const h = 0.42;
  for (let gx = -2; gx <= 2; gx++) {
    for (let gy = -3; gy <= 3; gy++) {
      const x = gx * w + (gy % 2 ? w / 2 : 0);
      const y = gy * h;
      const tone = tones[Math.floor(r() * tones.length)]!;
      c.fillStyle = tone;
      c.fillRect(x - w / 2 + 0.012, y - h / 2 + 0.012, w - 0.024, h - 0.024);
      // furrows
      c.strokeStyle = '#00000018';
      c.lineWidth = 0.01;
      const across = r() < 0.5;
      for (let k = -0.5; k <= 0.5; k += 0.08) {
        c.beginPath();
        if (across) {
          c.moveTo(x + k * w, y - h / 2 + 0.02);
          c.lineTo(x + k * w, y + h / 2 - 0.02);
        } else {
          c.moveTo(x - w / 2 + 0.02, y + k * h);
          c.lineTo(x + w / 2 - 0.02, y + k * h);
        }
        c.stroke();
      }
    }
  }
  // hedgerows along the field edges
  c.strokeStyle = '#5c6e2c';
  c.lineWidth = 0.022;
  for (let gy = -3; gy <= 3; gy++) {
    c.beginPath();
    c.moveTo(-2, gy * h + h / 2);
    c.lineTo(2, gy * h + h / 2);
    c.stroke();
  }
  c.restore();
  speckle(c, r, 260, ['#00000012', '#ffffff22'], 0.01, 0.02);
}

function hills(c: Ctx, r: () => number, L: GroundLayout) {
  c.fillStyle = '#b9653b';
  c.fillRect(-1, -1, 2, 2);
  for (let i = 0; i < 30; i++)
    blob(
      c,
      r() * 2 - 1,
      r() * 2 - 1,
      0.1 + r() * 0.2,
      0.06 + r() * 0.1,
      r() * 3,
      i % 2 ? '#c47446' : '#a8582f',
    );
  speckle(c, r, 600, ['#8a4424', '#d08858', '#9c5530'], 0.008, 0.022);
  // a terraced quarry pit: each step darker, with a lit lip
  const { fx, fy } = L;
  const steps = ['#ad5a31', '#9a4c28']; // a shallow dig, not a deep hole (owner: toned down)
  steps.forEach((fill, i) => {
    const rad = 0.22 - i * 0.07;
    const ox = fx + i * 0.015 * Math.cos(L.dir);
    const oy = fy + i * 0.015 * Math.sin(L.dir);
    wobble(c, r, ox, oy, rad, 0.18, 1.15);
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = '#e09a68';
    c.lineWidth = 0.008;
    c.stroke();
  });
  // a ramp down into the pit
  c.strokeStyle = '#c98656';
  c.lineWidth = 0.035;
  c.beginPath();
  c.moveTo(fx * 0.25, fy * 0.25);
  c.lineTo(fx * 0.7, fy * 0.7);
  c.stroke();
}

function mountains(c: Ctx, r: () => number, L: GroundLayout) {
  c.fillStyle = '#878d95';
  c.fillRect(-1, -1, 2, 2);
  // ridges: each a peak point and a base, the left side lit, the right side in shade
  for (let i = 0; i < 70; i++) {
    const x = r() * 2.2 - 1.1;
    const y = r() * 2.2 - 1.1;
    const s = 0.08 + r() * 0.16;
    const px = x + (r() - 0.5) * s * 0.4;
    const py = y - s * 0.7;
    c.fillStyle = ['#a7adb4', '#b8bdc3', '#9aa0a8'][i % 3]!;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(x - s, y + s * 0.4);
    c.lineTo(x, y + s * 0.5);
    c.closePath();
    c.fill();
    c.fillStyle = ['#5f656d', '#6b7179', '#575d65'][i % 3]!;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(x, y + s * 0.5);
    c.lineTo(x + s, y + s * 0.4);
    c.closePath();
    c.fill();
    if (s > 0.19 && r() < 0.6) blob(c, px, py + s * 0.12, s * 0.2, s * 0.1, 0, '#f2f4f6');
  }
  speckle(c, r, 400, ['#4a5058', '#b0b5bb', '#3f454d'], 0.008, 0.02);
  // a track leading to the mine
  c.strokeStyle = '#6a5a48';
  c.lineWidth = 0.035;
  c.beginPath();
  c.moveTo(L.fx * 0.3, L.fy * 0.3);
  c.lineTo(L.fx, L.fy);
  c.stroke();
}

function desert(c: Ctx, r: () => number, L: GroundLayout) {
  c.fillStyle = '#e4cb90';
  c.fillRect(-1, -1, 2, 2);
  c.save();
  c.rotate(L.dir);
  // dunes: a shaded lee slope under each wavy crest, then a bright crest line
  for (let k = -6; k <= 6; k++) {
    const y0 = k * 0.19 + (r() - 0.5) * 0.05;
    const amp = 0.05 + r() * 0.05;
    const ph = r() * 6;
    const crest = (x: number) => y0 + Math.sin(x * 3 + ph) * amp;
    c.beginPath();
    c.moveTo(-1.6, crest(-1.6));
    for (let x = -1.6; x <= 1.6; x += 0.05) c.lineTo(x, crest(x));
    for (let x = 1.6; x >= -1.6; x -= 0.05) c.lineTo(x, crest(x) + 0.07);
    c.closePath();
    const g = c.createLinearGradient(0, y0, 0, y0 + 0.08);
    g.addColorStop(0, '#c9a865');
    g.addColorStop(1, '#e4cb9000');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = '#f6e6bd';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(-1.6, crest(-1.6) - 0.004);
    for (let x = -1.6; x <= 1.6; x += 0.05) c.lineTo(x, crest(x) - 0.004);
    c.stroke();
  }
  c.restore();
  speckle(c, r, 300, ['#cfb176', '#f3e2b4'], 0.006, 0.014);
}

/** Paints one tile's ground into a square canvas of `size` px covering tile units [-1, 1]². */
export function paintGround(terrain: Terrain, hex: number, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.setTransform(size / 2, 0, 0, size / 2, size / 2, size / 2);
  const r = rng(hex * 131 + 7);
  const L = groundLayout(terrain, hex);
  if (terrain === 'forest') forest(c, r);
  else if (terrain === 'pasture') pasture(c, r, L);
  else if (terrain === 'fields') fields(c, r, L);
  else if (terrain === 'hills') hills(c, r, L);
  else if (terrain === 'mountains') mountains(c, r, L);
  else desert(c, r, L);
  // a soft darker rim so tiles read as separate pieces
  const v = c.createRadialGradient(0, 0, 0.6, 0, 0, 1.05);
  v.addColorStop(0, '#00000000');
  v.addColorStop(1, '#00000033');
  c.fillStyle = v;
  c.fillRect(-1, -1, 2, 2);
  return canvas;
}

const urlCache = new Map<string, string>();
/** The same painting as a data URL for the flat (SVG) board; cached per terrain and hex. */
export function groundUrl(terrain: Terrain, hex: number, size = 256): string {
  const key = `${terrain}:${hex}:${size}`;
  let u = urlCache.get(key);
  if (!u) {
    u = paintGround(terrain, hex, size).toDataURL('image/png');
    urlCache.set(key, u);
  }
  return u;
}
