/**
 * Procedural low-poly scenery per terrain (ART_DIRECTION.md "Tiles"). Everything static goes into the shared Kit
 * (merged into one mesh); moving parts (windmill sails) are returned as separate objects to animate.
 * Props keep clear of the centre (number token), the corners (settlements) and the edges (roads), and sit on the
 * painted ground from ui/groundPaint.ts: `layout` says where its feature (pond, quarry, mine) was painted.
 */
import * as THREE from 'three';
import type { Terrain } from '@webtan/engine';
import type { GroundLayout } from '../ui/groundPaint';
import { Kit, mat, rng, roughen, ringSpots, edgeReach, keepIn, SCENERY_LIMIT } from './kit';

// Shared unit geometries (centred on the origin, size 1).
const CONE7 = new THREE.ConeGeometry(1, 1, 7);
const CONE5 = new THREE.ConeGeometry(1, 1, 5);
const CYL7 = new THREE.CylinderGeometry(1, 1, 1, 7);
const STEM = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const ICO1 = new THREE.IcosahedronGeometry(1, 1);
const DODECA = new THREE.DodecahedronGeometry(1, 0);
const HEMI = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const SPHERE = new THREE.SphereGeometry(1, 8, 6);
const PEAK = new THREE.ConeGeometry(1, 1, 6, 3);
const OCTA = new THREE.OctahedronGeometry(1, 0);

/** base · local transform */
function at(base: THREE.Matrix4, ...a: Parameters<typeof mat>) {
  return base.clone().multiply(mat(...a));
}

export interface PropsOut {
  /** Objects that move every frame (e.g. windmill sails): rotate around their local Z. */
  spinners: THREE.Object3D[];
}

export function buildProps(
  kit: Kit,
  /** Shiny parts (ore crystals), drawn with a glinting material. */
  gems: Kit,
  terrain: Terrain,
  seed: number,
  layout: GroundLayout,
  cx: number,
  top: number,
  cz: number,
  spinnerMaterial: THREE.Material,
  scene: THREE.Object3D,
): PropsOut {
  const r = rng(seed * 7919 + 17);
  const spinners: THREE.Object3D[] = [];
  // Every prop is placed through here, so none can reach the roads and buildings along the edges.
  const ground = (x: number, z: number, yaw = 0, rad = 0.1) => {
    const [kx, kz] = keepIn(x, z, rad);
    return mat(cx + kx, top, cz + kz, 0, yaw, 0);
  };

  kit.sway = null;
  switch (terrain) {
    case 'forest': {
      kit.sway = top; // the trees sway in the wind
      const spots = ringSpots(r, 16, 0.5, 0.84);
      spots.forEach((p, i) => {
        const b = ground(p.x, p.z, r() * 6.28);
        if (i % 5 === 4) {
          // a round broadleaf tree
          kit.add(CYL7, '#6b4426', at(b, 0, 0.06 * p.s, 0, 0, 0, 0, 0.03 * p.s, 0.12 * p.s, 0.03 * p.s));
          kit.add(
            ICO1,
            '#4f8a3a',
            at(b, 0, 0.2 * p.s, 0, 0, 0, 0, 0.13 * p.s, 0.11 * p.s, 0.13 * p.s),
            0.12,
            r,
          );
          return;
        }
        const tint = ['#2f6b3a', '#285f33', '#356f3c', '#2b6436'][i % 4]!;
        kit.add(CYL7, '#5b3a20', at(b, 0, 0.05 * p.s, 0, 0, 0, 0, 0.03 * p.s, 0.1 * p.s, 0.03 * p.s));
        const tiers: [number, number, number][] = [
          [0.17, 0.2, 0.08],
          [0.135, 0.18, 0.18],
          [0.095, 0.16, 0.28],
        ];
        for (const [rad, h, y] of tiers) {
          kit.add(
            CONE7,
            tint,
            at(b, 0, (y + h / 2) * p.s, 0, 0, 0, 0, rad * p.s, h * p.s, rad * p.s),
            0.1,
            r,
          );
        }
      });
      // a woodcutter's pile of logs and a chopping stump
      {
        const lb = ground(layout.fx, layout.fy, layout.dir, 0.14);
        for (const [y, n] of [
          [0.025, 3],
          [0.065, 2],
          [0.105, 1],
        ] as const)
          for (let i = 0; i < n; i++)
            kit.add(
              CYL7,
              i % 2 ? '#8a5a33' : '#7a4e2a',
              at(lb, (i - (n - 1) / 2) * 0.05, y, 0, Math.PI / 2, 0, 0, 0.024, 0.2, 0.024),
              0.08,
              r,
            );
        kit.add(CYL7, '#9a7046', at(lb, 0.15, 0.025, 0.06, 0, 0, 0, 0.04, 0.05, 0.04));
      }
      const st = ringSpots(r, 3, 0.3, 0.6);
      st.forEach((p) =>
        kit.add(ICO1, '#3f7a3d', at(ground(p.x, p.z), 0, 0.02, 0, 0, 0, 0, 0.05, 0.035, 0.05), 0.15, r),
      );
      kit.sway = null;
      break;
    }

    case 'pasture': {
      // grass tufts and a few flowers
      const nearPond = (x: number, z: number) => Math.hypot(x - layout.fx, z - layout.fy) < 0.3;
      for (let i = 0; i < 16; i++) {
        const a = r() * 6.28;
        const d = 0.35 + r() * 0.5;
        if (nearPond(Math.cos(a) * d, Math.sin(a) * d)) continue;
        const b = ground(Math.cos(a) * d, Math.sin(a) * d, r() * 6.28);
        kit.add(
          CONE5,
          r() < 0.5 ? '#6fa23e' : '#7fb34a',
          at(b, 0, 0.025, 0, 0, 0, 0, 0.025, 0.05, 0.025),
          0.1,
          r,
        );
        if (r() < 0.3)
          kit.add(SPHERE, r() < 0.5 ? '#fff8e0' : '#f2d34a', at(b, 0.03, 0.012, 0, 0, 0, 0, 0.012));
      }
      // sheep
      // reeds round the pond
      for (let i = 0; i < 9; i++) {
        const a = r() * 6.28;
        const b = ground(layout.fx + Math.cos(a) * 0.24, layout.fy + Math.sin(a) * 0.19, 0, 0.02);
        kit.add(CYL7, '#4f7a30', at(b, 0, 0.04, 0, (r() - 0.5) * 0.3, 0, 0, 0.005, 0.08, 0.005));
        if (i % 3 === 0) kit.add(CYL7, '#6b4a2a', at(b, 0, 0.08, 0, 0, 0, 0, 0.009, 0.025, 0.009));
      }
      ringSpots(r, 7, 0.4, 0.8)
        .filter((p) => !nearPond(p.x, p.z))
        .forEach((p) => {
          const b = ground(p.x, p.z, r() * 6.28);
          const s = p.s * 0.95;
          kit.add(ICO1, '#f4efe2', at(b, 0, 0.085 * s, 0, 0, 0, 0, 0.09 * s, 0.065 * s, 0.065 * s), 0.07, r);
          kit.add(BOX, '#3d332b', at(b, 0.09 * s, 0.1 * s, 0, 0, 0, 0.2, 0.05 * s, 0.05 * s, 0.045 * s));
          for (const [lx, lz] of [
            [0.05, 0.03],
            [0.05, -0.03],
            [-0.05, 0.03],
            [-0.05, -0.03],
          ] as const) {
            kit.add(
              CYL7,
              '#3d332b',
              at(b, lx * s, 0.025 * s, lz * s, 0, 0, 0, 0.011 * s, 0.05 * s, 0.011 * s),
            );
          }
        });
      // a short fence
      const fa = r() * 6.28;
      const fb = ground(Math.cos(fa) * 0.62, Math.sin(fa) * 0.62, -fa + Math.PI / 2);
      for (const fx of [-0.14, 0, 0.14])
        kit.add(BOX, '#8a5a33', at(fb, fx, 0.045, 0, 0, 0, 0, 0.018, 0.09, 0.018));
      for (const fy of [0.035, 0.07]) kit.add(BOX, '#a8774a', at(fb, 0, fy, 0, 0, 0, 0, 0.3, 0.012, 0.01));
      break;
    }

    case 'fields': {
      kit.sway = top; // the wheat sways in the wind
      // Rows of wheat stalks with golden ears, along one of the hex's edge directions.
      const theta = layout.dir;
      const ux = Math.cos(theta);
      const uz = Math.sin(theta);
      const vx = -uz;
      const vz = ux;
      for (let row = -7; row <= 7; row++) {
        const off = row * 0.1;
        for (let t = -0.9; t <= 0.9; t += 0.045) {
          const x = ux * t + vx * off + (r() - 0.5) * 0.02;
          const z = uz * t + vz * off + (r() - 0.5) * 0.02;
          const d = Math.hypot(x, z);
          if (edgeReach(x, z) > SCENERY_LIMIT - 0.03 || d < 0.36) continue;
          // which painted patch this is (same grid as groundPaint fields): leave about a third unplanted
          const pu = x * ux + z * uz;
          const pv = -x * uz + z * ux;
          const gy = Math.round(pv / 0.42);
          const gx = Math.round((pu - (gy % 2 ? 0.31 : 0)) / 0.62);
          if ((((gx * 7 + gy * 13 + seed) % 3) + 3) % 3 === 0) continue;
          let corner = false;
          for (let k = 0; k < 6; k++) {
            const ca = ((-30 + 60 * k) * Math.PI) / 180;
            if (Math.hypot(x - Math.cos(ca) * 0.95, z - Math.sin(ca) * 0.95) < 0.3) corner = true;
          }
          if (corner) continue;
          const h = 0.1 + r() * 0.04;
          const lean = (r() - 0.5) * 0.25;
          const b = mat(cx + x, top, cz + z, lean, r() * 6.28, (r() - 0.5) * 0.25);
          kit.add(STEM, '#c9a646', at(b, 0, h / 2, 0, 0, 0, 0, 0.006, h, 0.006));
          kit.add(
            CONE5,
            r() < 0.5 ? '#ecc65a' : '#f2d77e',
            at(b, 0, h + 0.012, 0, Math.PI, 0, 0, 0.016, 0.05, 0.016),
            0.08,
            r,
          );
        }
      }
      kit.sway = null;
      // A windmill on most fields (the owner liked it), otherwise a haystack.
      const wa = r() * 6.28;
      const wx = Math.cos(wa) * 0.46;
      const wz = Math.sin(wa) * 0.46;
      if (r() < 0.7) {
        const b = ground(wx, wz, 0);
        kit.add(
          new THREE.CylinderGeometry(0.06, 0.09, 1, 8),
          '#f1e6c8',
          at(b, 0, 0.16, 0, 0, 0, 0, 1, 0.32, 1),
          0.04,
          r,
        );
        kit.add(CONE7, '#a8482a', at(b, 0, 0.37, 0, 0, 0, 0, 0.085, 0.12, 0.085), 0.05, r);
        kit.add(BOX, '#5a3a22', at(b, 0, 0.04, 0.08, 0, 0, 0, 0.04, 0.07, 0.02));
        // sails: a separate object that spins, facing outwards from the tile centre
        const sails = new THREE.Group();
        const sk = new Kit();
        for (let k = 0; k < 4; k++) {
          const m = mat(0, 0, 0, 0, 0, (k * Math.PI) / 2);
          sk.add(BOX, '#7a5230', m.clone().multiply(mat(0, 0.13, 0, 0, 0, 0, 0.012, 0.26, 0.012)));
          sk.add(BOX, '#f4ebd0', m.clone().multiply(mat(0.03, 0.15, 0, 0, 0, 0, 0.05, 0.2, 0.004)), 0.05, r);
        }
        const sm = sk.build(spinnerMaterial);
        if (sm) sails.add(sm);
        const outward = Math.atan2(wx, wz);
        sails.position.set(cx + wx + Math.sin(outward) * 0.09, top + 0.3, cz + wz + Math.cos(outward) * 0.09);
        sails.rotation.y = outward;
        scene.add(sails);
        spinners.push(sails);
      } else {
        const b = ground(wx, wz, r() * 6.28);
        kit.add(CYL7, '#e2bd55', at(b, 0, 0.05, 0, 0, 0, 0, 0.09, 0.1, 0.09), 0.08, r);
        kit.add(CONE7, '#ecc65a', at(b, 0, 0.14, 0, 0, 0, 0, 0.095, 0.1, 0.095), 0.08, r);
      }
      break;
    }

    case 'hills': {
      // The quarry pit is painted at layout.fx/fy; boulders and cut blocks sit on its rim, a crane leans over it.
      const qa = Math.atan2(layout.fy, layout.fx);
      for (let i = 0; i < 4; i++) {
        const a = r() * 6.28;
        const b = ground(layout.fx + Math.cos(a) * 0.25, layout.fy + Math.sin(a) * 0.21, r() * 6.28, 0.05);
        const sz = 0.03 + r() * 0.03;
        kit.add(
          roughen(DODECA, 0.35, r),
          ['#9a4b2b', '#b5562d', '#7d3a20'][i % 3]!,
          at(b, 0, sz * 0.5, 0, r(), r(), r(), sz),
          0.1,
          r,
        );
      }
      {
        const cb = ground(layout.fx * 0.75, layout.fy * 0.75, qa, 0.1);
        kit.add(BOX, '#6b4426', at(cb, 0, 0.11, 0, 0, 0, 0, 0.02, 0.22, 0.02));
        kit.add(BOX, '#6b4426', at(cb, 0.08, 0.21, 0, 0, 0, -0.35, 0.2, 0.016, 0.016));
        kit.add(CYL7, '#d8cfb8', at(cb, 0.17, 0.15, 0, 0, 0, 0, 0.003, 0.12, 0.003));
        kit.add(BOX, '#c25432', at(cb, 0.17, 0.085, 0, 0, 0, 0, 0.05, 0.03, 0.04));
      }
      const base = qa + Math.PI;
      // a running-bond brick wall: separate bricks with pale mortar showing between them
      {
        const wa = base;
        const wb = ground(Math.cos(wa) * 0.58, Math.sin(wa) * 0.58, -wa + Math.PI / 2, 0.16);
        const BW = 0.085;
        const BH = 0.036;
        kit.add(BOX, '#d9c7a0', at(wb, 0, 0.085, 0, 0, 0, 0, 0.36, 0.17, 0.036));
        for (let row = 0; row < 4; row++) {
          const off = row % 2 ? BW / 2 : 0;
          for (let i = -2; i <= 2; i++) {
            const x = i * (BW + 0.007) + off - BW / 4;
            if (Math.abs(x) > 0.17 - BW / 2 + 0.001) continue;
            const tone = ['#b5452b', '#c25432', '#a83f26', '#cc5e3a'][(row * 3 + i + 5) % 4]!;
            kit.add(BOX, tone, at(wb, x, 0.022 + row * (BH + 0.006), 0, 0, 0, 0, BW, BH, 0.046), 0.08, r);
          }
        }
      }
      // a pallet stacked with bricks
      {
        const pa = base + Math.PI * (0.6 + r() * 0.2);
        const pb = ground(Math.cos(pa) * 0.6, Math.sin(pa) * 0.6, -pa);
        kit.add(BOX, '#8a5a33', at(pb, 0, 0.012, 0, 0, 0, 0, 0.29, 0.024, 0.19));
        for (let layer = 0; layer < 3; layer++) {
          const across = layer % 2 === 1;
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 2; j++) {
              const x = across ? (j - 0.5) * 0.09 : (i - 1) * 0.09;
              const z = across ? (i - 1) * 0.055 : (j - 0.5) * 0.085;
              kit.add(
                BOX,
                ['#b5452b', '#c25432', '#a83f26'][(i + j + layer) % 3]!,
                at(pb, x, 0.045 + layer * 0.042, z, 0, across ? Math.PI / 2 : 0, 0, 0.082, 0.036, 0.046),
                0.1,
                r,
              );
            }
          }
        }
      }
      // a kiln with a chimney and a wisp of smoke (a size up in the board visual pass, D231)
      {
        const ka = base + Math.PI * (1.75 + r() * 0.15);
        const kb = ground(Math.cos(ka) * 0.58, Math.sin(ka) * 0.58, r() * 6.28, 0.14);
        const K = 1.35;
        kit.add(CYL7, '#9a4b2b', at(kb, 0, 0.06 * K, 0, 0, 0, 0, 0.095 * K, 0.12 * K, 0.095 * K), 0.08, r);
        kit.add(HEMI, '#b5562d', at(kb, 0, 0.12 * K, 0, 0, 0, 0, 0.095 * K, 0.08 * K, 0.095 * K), 0.08, r);
        kit.add(BOX, '#7d321b', at(kb, 0.05 * K, 0.2 * K, 0, 0, 0, 0, 0.035 * K, 0.14 * K, 0.035 * K));
        kit.add(BOX, '#2a1510', at(kb, 0, 0.04 * K, 0.09 * K, 0, 0, 0, 0.05 * K, 0.06 * K, 0.012));
        kit.add(BOX, '#ffb347', at(kb, 0, 0.035 * K, 0.088 * K, 0, 0, 0, 0.03 * K, 0.03 * K, 0.012));
        kit.add(SPHERE, '#d9d2c6', at(kb, 0.05 * K, 0.33 * K, 0, 0, 0, 0, 0.03, 0.025, 0.03));
        kit.add(SPHERE, '#e6e0d6', at(kb, 0.07 * K, 0.38 * K, 0.01, 0, 0, 0, 0.022, 0.018, 0.022));
      }
      // rolling hills with grass on top and a cut clay face (D231: the tile read as flat brown dirt)
      for (const ma of [base + Math.PI * 0.32, base + Math.PI * 1.38]) {
        const mb = ground(Math.cos(ma) * 0.6, Math.sin(ma) * 0.6, -ma, 0.17);
        kit.add(HEMI, '#a85a34', at(mb, 0, 0, 0, 0, 0, 0, 0.19, 0.13, 0.14), 0.06, r);
        kit.add(HEMI, '#c7703f', at(mb, 0, 0.002, 0.04, 0, 0, 0, 0.15, 0.1, 0.09), 0.06, r);
        kit.add(HEMI, '#7f8f3c', at(mb, 0, 0.075, -0.02, 0, 0, 0, 0.13, 0.06, 0.1), 0.08, r);
        kit.add(HEMI, '#8fa045', at(mb, -0.03, 0.105, -0.03, 0, 0, 0, 0.07, 0.035, 0.05), 0.08, r);
      }
      break;
    }

    case 'mountains': {
      // two jagged stone peaks with snow
      ringSpots(r, 4, 0.54, 0.74)
        .filter((p) => Math.hypot(p.x - layout.fx, p.z - layout.fy) > 0.32)
        .forEach((p, i) => {
          const w = (0.16 + r() * 0.06) * p.s;
          const b = ground(p.x, p.z, r() * 6.28, w);
          const h = (0.4 + r() * 0.16) * p.s;
          kit.add(
            roughen(PEAK, 0.22, r),
            i % 2 ? '#7d838c' : '#6f747c',
            at(b, 0, h / 2, 0, 0, 0, 0, w, h, w * 0.9),
            0.16,
            r,
          );
          kit.add(
            roughen(PEAK, 0.15, r),
            '#f2f4f6',
            at(b, 0, h * 0.82, 0, 0, 0, 0, w * 0.38, h * 0.36, w * 0.35),
            0.04,
            r,
          );
        });
      // ore outcrops: dark rock studded with bright crystals
      const crystalCluster = (b: THREE.Matrix4, n: number, scale: number) => {
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 6.28 + r();
          gems.add(
            OCTA,
            ['#8fc3ee', '#b7dcf7', '#6fa8d8'][k % 3]!,
            at(
              b,
              Math.cos(a) * 0.03 * scale,
              0.04 * scale,
              Math.sin(a) * 0.03 * scale,
              (r() - 0.5) * 0.7,
              r() * 6.28,
              (r() - 0.5) * 0.7,
              0.016 * scale,
              0.05 * scale,
              0.016 * scale,
            ),
            0.1,
            r,
          );
        }
      };
      ringSpots(r, 3, 0.36, 0.74).forEach((p, i) => {
        const b = ground(p.x, p.z, r() * 6.28);
        const s = 0.07 + r() * 0.03;
        kit.add(
          roughen(DODECA, 0.35, r),
          i % 2 ? '#3f454d' : '#4a515b',
          at(b, 0, s * 0.55, 0, r(), r(), r(), s, s * 0.8, s),
          0.12,
          r,
        );
        crystalCluster(at(b, 0, s * 0.6, 0), 4, 1.1);
      });
      // scree
      for (let i = 0; i < 8; i++) {
        const a = r() * 6.28;
        const d = 0.34 + r() * 0.5;
        const s = 0.02 + r() * 0.03;
        kit.add(
          roughen(DODECA, 0.4, r),
          ['#8b9199', '#6f747c', '#9aa0a8'][i % 3]!,
          at(ground(Math.cos(a) * d, Math.sin(a) * d), 0, s * 0.6, 0, r(), r(), r(), s),
          0.12,
          r,
        );
      }
      // a mine mouth, rails and a cart full of ore
      const ma = Math.atan2(layout.fy, layout.fx);
      const mb = ground(layout.fx, layout.fy, -ma - Math.PI / 2, 0.14);
      kit.add(HEMI, '#6f747c', at(mb, 0, 0, -0.03, 0, 0, 0, 0.13, 0.13, 0.09), 0.12, r);
      kit.add(BOX, '#1e1611', at(mb, 0, 0.045, 0.05, 0, 0, 0, 0.07, 0.09, 0.02));
      kit.add(BOX, '#7a5230', at(mb, -0.042, 0.05, 0.06, 0, 0, 0, 0.016, 0.1, 0.022));
      kit.add(BOX, '#7a5230', at(mb, 0.042, 0.05, 0.06, 0, 0, 0, 0.016, 0.1, 0.022));
      kit.add(BOX, '#7a5230', at(mb, 0, 0.102, 0.06, 0, 0, 0, 0.11, 0.018, 0.024));
      for (const sx of [-0.02, 0.02])
        kit.add(BOX, '#5a4a3a', at(mb, sx, 0.004, 0.16, 0, 0, 0, 0.006, 0.006, 0.2));
      const cart = at(mb, 0, 0, 0.2);
      kit.add(BOX, '#7a5230', at(cart, 0, 0.04, 0, 0, 0, 0, 0.07, 0.045, 0.09), 0.06, r);
      for (const [wx, wz] of [
        [-0.038, -0.03],
        [0.038, -0.03],
        [-0.038, 0.03],
        [0.038, 0.03],
      ] as const)
        kit.add(CYL7, '#2a2522', at(cart, wx, 0.015, wz, 0, 0, Math.PI / 2, 0.015, 0.008, 0.015));
      kit.add(roughen(DODECA, 0.4, r), '#3f454d', at(cart, 0, 0.068, 0, 0, 0, 0, 0.04, 0.022, 0.05), 0.12, r);
      crystalCluster(at(cart, 0, 0.06, 0), 3, 0.7);
      break;
    }

    case 'desert': {
      // Dunes with a shaded lee side and a lit crest, a cactus, bleached bones and stones (D231: the desert was a
      // flat beige slab from the home view).
      ringSpots(r, 3, 0.44, 0.74).forEach((p) => {
        const b = ground(p.x, p.z, layout.dir, 0.22);
        kit.add(HEMI, '#c9a86a', at(b, 0.02, 0, 0.02, 0, 0, 0, 0.3 * p.s, 0.11 * p.s, 0.15 * p.s), 0.04, r);
        kit.add(HEMI, '#e6cd8f', at(b, -0.02, 0, -0.01, 0, 0, 0, 0.28 * p.s, 0.1 * p.s, 0.13 * p.s), 0.04, r);
        kit.add(
          HEMI,
          '#f4e2b0',
          at(b, -0.05, 0.05 * p.s, -0.02, 0, 0, 0, 0.16 * p.s, 0.06 * p.s, 0.06 * p.s),
          0.04,
          r,
        );
      });
      // a cactus with two arms
      {
        const b = ground(-layout.fx, -layout.fy, r() * 6.28, 0.12);
        const G = '#4f8a3e';
        kit.add(CYL7, G, at(b, 0, 0.12, 0, 0, 0, 0, 0.026, 0.24, 0.026), 0.05, r);
        kit.add(SPHERE, G, at(b, 0, 0.24, 0, 0, 0, 0, 0.026, 0.02, 0.026));
        kit.add(CYL7, G, at(b, 0.035, 0.1, 0, 0, 0, Math.PI / 2, 0.016, 0.05, 0.016));
        kit.add(CYL7, G, at(b, 0.058, 0.145, 0, 0, 0, 0, 0.016, 0.09, 0.016));
        kit.add(SPHERE, G, at(b, 0.058, 0.19, 0, 0, 0, 0, 0.016, 0.014, 0.016));
        kit.add(CYL7, G, at(b, -0.033, 0.14, 0, 0, 0, Math.PI / 2, 0.014, 0.045, 0.014));
        kit.add(CYL7, G, at(b, -0.054, 0.17, 0, 0, 0, 0, 0.014, 0.06, 0.014));
        kit.add(SPHERE, G, at(b, -0.054, 0.2, 0, 0, 0, 0, 0.014, 0.012, 0.014));
        kit.add(SPHERE, '#e85d75', at(b, 0, 0.262, 0, 0, 0, 0, 0.012));
      }
      // a dry bush
      {
        const a = r() * 6.28;
        const b = ground(Math.cos(a) * 0.35, Math.sin(a) * 0.35, r() * 6.28);
        for (let k = 0; k < 5; k++)
          kit.add(
            CYL7,
            '#7a6040',
            at(b, 0, 0.04, 0, (r() - 0.5) * 1.2, r() * 6.28, (r() - 0.5) * 1.2, 0.004, 0.09, 0.004),
          );
      }
      // bleached bones
      {
        const a = r() * 6.28;
        const b = ground(Math.cos(a) * 0.55, Math.sin(a) * 0.55, r() * 6.28);
        kit.add(CYL7, '#efe6d0', at(b, 0, 0.008, 0, 0, 0.5, Math.PI / 2, 0.008, 0.1, 0.008));
        kit.add(CYL7, '#efe6d0', at(b, 0.01, 0.01, 0.02, 0, -0.6, Math.PI / 2, 0.007, 0.08, 0.007));
        kit.add(SPHERE, '#f4eedc', at(b, -0.06, 0.018, 0.01, 0, 0, 0, 0.026, 0.02, 0.022));
      }
      for (let i = 0; i < 3; i++) {
        const a = r() * 6.28;
        kit.add(
          roughen(DODECA, 0.3, r),
          ['#b89a6e', '#c8b089', '#a88a5e'][i]!,
          at(ground(Math.cos(a) * 0.6, Math.sin(a) * 0.6), 0, 0.01, 0, r(), r(), r(), 0.03 + i * 0.008),
          0.08,
          r,
        );
      }
      break;
    }
  }
  return { spinners };
}
