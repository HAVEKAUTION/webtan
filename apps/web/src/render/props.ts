/**
 * Procedural low-poly scenery per terrain (ART_DIRECTION.md "Tiles"). Everything static goes into the shared Kit
 * (merged into one mesh); moving parts (windmill sails) are returned as separate objects to animate.
 * Props keep clear of the centre (number token) and the corners (where settlements stand).
 */
import * as THREE from 'three';
import type { Terrain } from '@webtan/engine';
import { Kit, mat, rng, roughen, ringSpots } from './kit';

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

/** base · local transform */
function at(base: THREE.Matrix4, ...a: Parameters<typeof mat>) {
  return base.clone().multiply(mat(...a));
}

/** The tile-top colour for each terrain (a little darker than the props so they stand out). */
export const TILE_TOP: Record<Terrain, string> = {
  forest: '#3d6e35',
  pasture: '#86b94e',
  fields: '#b8913c',
  hills: '#b0673f',
  mountains: '#7f848b',
  desert: '#e1cf9a',
};

export interface PropsOut {
  /** Objects that move every frame (e.g. windmill sails): rotate around their local Z. */
  spinners: THREE.Object3D[];
}

export function buildProps(
  kit: Kit,
  terrain: Terrain,
  seed: number,
  cx: number,
  top: number,
  cz: number,
  spinnerMaterial: THREE.Material,
  scene: THREE.Object3D,
): PropsOut {
  const r = rng(seed * 7919 + 17);
  const spinners: THREE.Object3D[] = [];
  const ground = (x: number, z: number, yaw = 0) => mat(cx + x, top, cz + z, 0, yaw, 0);

  switch (terrain) {
    case 'forest': {
      const spots = ringSpots(r, 11, 0.36, 0.8);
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
      // a stump and some undergrowth
      const st = ringSpots(r, 3, 0.3, 0.6);
      st.forEach((p) =>
        kit.add(ICO1, '#3f7a3d', at(ground(p.x, p.z), 0, 0.02, 0, 0, 0, 0, 0.05, 0.035, 0.05), 0.15, r),
      );
      break;
    }

    case 'pasture': {
      // grass tufts and a few flowers
      for (let i = 0; i < 26; i++) {
        const a = r() * 6.28;
        const d = 0.35 + r() * 0.5;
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
      ringSpots(r, 4, 0.42, 0.72).forEach((p) => {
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
          kit.add(CYL7, '#3d332b', at(b, lx * s, 0.025 * s, lz * s, 0, 0, 0, 0.011 * s, 0.05 * s, 0.011 * s));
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
      // Rows of wheat stalks with golden ears, along one of the hex's edge directions.
      const theta = [0, Math.PI / 3, (2 * Math.PI) / 3][Math.floor(r() * 3)]!;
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
          if (d > 0.8 || d < 0.36) continue;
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
      // A windmill on most fields (the owner liked it), otherwise a haystack.
      const wa = r() * 6.28;
      const wx = Math.cos(wa) * 0.62;
      const wz = Math.sin(wa) * 0.62;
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
        sails.position.set(cx + wx + Math.sin(outward) * 0.1, top + 0.3, cz + wz + Math.cos(outward) * 0.1);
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
      // terraced clay mounds
      ringSpots(r, 3, 0.45, 0.72).forEach((p) => {
        const b = ground(p.x, p.z, r() * 6.28);
        kit.add(HEMI, '#a9552f', at(b, 0, 0, 0, 0, 0, 0, 0.22 * p.s, 0.16 * p.s, 0.18 * p.s), 0.1, r);
        kit.add(
          HEMI,
          '#c26a3f',
          at(b, 0.02, 0.08 * p.s, 0, 0, 0, 0, 0.14 * p.s, 0.12 * p.s, 0.12 * p.s),
          0.1,
          r,
        );
        kit.add(
          HEMI,
          '#d4865a',
          at(b, 0.03, 0.15 * p.s, 0, 0, 0, 0, 0.07 * p.s, 0.06 * p.s, 0.06 * p.s),
          0.1,
          r,
        );
      });
      // a pallet of bricks: clearly separate, rectangular bricks in courses
      const pa = r() * 6.28;
      const pb = ground(Math.cos(pa) * 0.6, Math.sin(pa) * 0.6, -pa);
      kit.add(BOX, '#8a5a33', at(pb, 0, 0.01, 0, 0, 0, 0, 0.24, 0.02, 0.15));
      for (let layer = 0; layer < 3; layer++) {
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 2; j++) {
            const across = layer % 2 === 1;
            const x = across ? (j - 0.5) * 0.075 : (i - 1) * 0.075;
            const z = across ? (i - 1) * 0.045 : (j - 0.5) * 0.065;
            kit.add(
              BOX,
              '#b5452b',
              at(pb, x, 0.035 + layer * 0.034, z, 0, across ? Math.PI / 2 : 0, 0, 0.068, 0.03, 0.038),
              0.14,
              r,
            );
          }
        }
      }
      // a kiln
      const ka = pa + Math.PI * (0.7 + r() * 0.6);
      const kb = ground(Math.cos(ka) * 0.6, Math.sin(ka) * 0.6, r() * 6.28);
      kit.add(CYL7, '#9a4b2b', at(kb, 0, 0.05, 0, 0, 0, 0, 0.08, 0.1, 0.08), 0.08, r);
      kit.add(HEMI, '#b5562d', at(kb, 0, 0.1, 0, 0, 0, 0, 0.08, 0.07, 0.08), 0.08, r);
      kit.add(BOX, '#7d321b', at(kb, 0.04, 0.17, 0, 0, 0, 0, 0.03, 0.1, 0.03));
      kit.add(BOX, '#2a1510', at(kb, 0, 0.035, 0.075, 0, 0, 0, 0.04, 0.05, 0.01));
      break;
    }

    case 'mountains': {
      // jagged stone peaks: faceted greys with snow caps
      ringSpots(r, 3, 0.45, 0.66).forEach((p, i) => {
        const b = ground(p.x, p.z, r() * 6.28);
        const h = (0.42 + r() * 0.18) * p.s;
        const w = (0.22 + r() * 0.06) * p.s;
        const rock = roughen(PEAK, 0.22, r);
        kit.add(rock, i % 2 ? '#7d838c' : '#6f747c', at(b, 0, h / 2, 0, 0, 0, 0, w, h, w * 0.9), 0.16, r);
        const cap = roughen(PEAK, 0.15, r);
        kit.add(cap, '#f2f4f6', at(b, 0, h * 0.82, 0, 0, 0, 0, w * 0.38, h * 0.36, w * 0.35), 0.04, r);
      });
      // boulders and scree
      for (let i = 0; i < 9; i++) {
        const a = r() * 6.28;
        const d = 0.34 + r() * 0.5;
        const s = 0.025 + r() * 0.04;
        kit.add(
          roughen(DODECA, 0.4, r),
          ['#8b9199', '#6f747c', '#9aa0a8'][i % 3]!,
          at(ground(Math.cos(a) * d, Math.sin(a) * d), 0, s * 0.6, 0, r(), r(), r(), s),
          0.12,
          r,
        );
      }
      // a mine mouth with a timber frame
      const ma = r() * 6.28;
      const mb = ground(Math.cos(ma) * 0.4, Math.sin(ma) * 0.4, -ma - Math.PI / 2);
      kit.add(BOX, '#1e1611', at(mb, 0, 0.04, 0, 0, 0, 0, 0.07, 0.08, 0.02));
      kit.add(BOX, '#7a5230', at(mb, -0.04, 0.045, 0.005, 0, 0, 0, 0.014, 0.09, 0.02));
      kit.add(BOX, '#7a5230', at(mb, 0.04, 0.045, 0.005, 0, 0, 0, 0.014, 0.09, 0.02));
      kit.add(BOX, '#7a5230', at(mb, 0, 0.092, 0.005, 0, 0, 0, 0.1, 0.016, 0.022));
      break;
    }

    case 'desert': {
      // dunes with a lit crest
      ringSpots(r, 3, 0.45, 0.72).forEach((p) => {
        const b = ground(p.x, p.z, r() * 6.28);
        kit.add(HEMI, '#e3cd94', at(b, 0, 0, 0, 0, 0, 0, 0.26 * p.s, 0.07 * p.s, 0.13 * p.s), 0.04, r);
        kit.add(
          HEMI,
          '#efdcaa',
          at(b, -0.03, 0.03 * p.s, 0, 0, 0, 0, 0.16 * p.s, 0.05 * p.s, 0.07 * p.s),
          0.04,
          r,
        );
      });
      // wind ripples
      for (let i = 0; i < 10; i++) {
        const a = r() * 6.28;
        const d = 0.3 + r() * 0.5;
        kit.add(
          BOX,
          '#cdb57a',
          at(ground(Math.cos(a) * d, Math.sin(a) * d, 0.4), 0, 0.003, 0, 0, 0, 0, 0.14, 0.006, 0.01),
        );
      }
      // cacti
      ringSpots(r, 2, 0.4, 0.7).forEach((p) => {
        const b = ground(p.x, p.z, r() * 6.28);
        const h = 0.16 * p.s;
        kit.add(CYL7, '#3f7a3d', at(b, 0, h / 2, 0, 0, 0, 0, 0.022, h, 0.022), 0.08, r);
        kit.add(CYL7, '#3f7a3d', at(b, 0.035, h * 0.55, 0, 0, 0, 0, 0.014, h * 0.35, 0.014), 0.08, r);
        kit.add(CYL7, '#3f7a3d', at(b, 0.02, h * 0.4, 0, 0, 0, Math.PI / 2, 0.014, 0.04, 0.014), 0.08, r);
      });
      // a bleached rock arch
      const aa = r() * 6.28;
      kit.add(
        new THREE.TorusGeometry(0.08, 0.028, 5, 9, Math.PI),
        '#c8a77a',
        at(ground(Math.cos(aa) * 0.62, Math.sin(aa) * 0.62, r() * 6.28), 0, 0, 0),
        0.1,
        r,
      );
      break;
    }
  }
  return { spinners };
}
