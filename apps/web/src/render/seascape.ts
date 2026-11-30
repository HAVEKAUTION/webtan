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

function islet(seed: number, material: THREE.Material): THREE.Group {
  const r = rng(seed);
  const k = new Kit();
  const w = 0.35 + r() * 0.25;
  k.add(HEMI, '#e2cf98', mat(0, -0.06, 0, 0, 0, 0, w, 0.16, w * 0.8), 0.05, r);
  k.add(HEMI, '#7fae4a', mat(0.04, 0.02, 0, 0, 0, 0, w * 0.55, 0.08, w * 0.45), 0.08, r);
  for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
    // a leaning palm: trunk and a crown of drooping leaves
    const a = r() * 6.28;
    const x = Math.cos(a) * w * 0.3;
    const z = Math.sin(a) * w * 0.25;
    const lean = 0.25 + r() * 0.2;
    const top = new THREE.Vector3(x + Math.sin(lean) * 0.25, 0.28, z);
    k.add(CYL, '#8a6a44', mat(x + Math.sin(lean) * 0.12, 0.14, z, 0, 0, -lean, 0.014, 0.28, 0.014));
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
  const g = new THREE.Group();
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
}

/** Ships circle at radius between `inner` and `outer` around `centre`; islets sit further out. */
export function createSeascape(centre: THREE.Vector3, inner: number, seed: number): Seascape {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });
  const r = rng(seed + 991);
  const ships = ['#c0392b', '#2e6fd8', '#e0a030'].map((c, i) => {
    const s = ship(c, seed + i * 31, material);
    const orbit = inner + 0.9 + i * 0.9 + r() * 0.4;
    const speed = (0.025 + r() * 0.02) * (i % 2 ? -1 : 1);
    const phase = r() * 6.28;
    group.add(s);
    return { s, orbit, speed, phase };
  });
  const islets: THREE.Group[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.28 + r() * 0.9;
    const d = inner + 3.6 + r() * 2.2;
    const g = islet(seed + 100 + i, material);
    g.position.set(centre.x + Math.cos(a) * d, 0, centre.z + Math.sin(a) * d);
    g.rotation.y = r() * 6.28;
    group.add(g);
    islets.push(g);
  }
  return {
    group,
    tick(t: number) {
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
      }
    },
  };
}
