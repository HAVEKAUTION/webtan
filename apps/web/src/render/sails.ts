/**
 * Sailing ships that feel the wind (owner 2026-11-30): cloth sails that belly out with the breeze and flap
 * when it comes from ahead, yards that swing round to catch it, a pennant streaming downwind, a hull that
 * heels in the gusts and a wake that grows with speed. One shared wind blows over the whole sea.
 */
import * as THREE from 'three';

/** The wind at time t: a slowly turning direction (radians, the way it blows) and a gusty strength 0..1. */
export function windAt(t: number): { dir: number; strength: number } {
  const dir = 0.6 + Math.sin(t * 0.013) * 1.2 + Math.sin(t * 0.031) * 0.3;
  const gust = 0.55 + Math.sin(t * 0.21) * 0.2 + Math.sin(t * 0.53 + 1.3) * 0.15 + Math.sin(t * 1.7) * 0.05;
  return { dir, strength: Math.min(1, Math.max(0.15, gust)) };
}

interface Cloth {
  mesh: THREE.Mesh;
  base: Float32Array;
  w: number;
  h: number;
}

function cloth(w: number, h: number, material: THREE.Material): Cloth {
  // In the ship's frame the sail spans z (width) and y (height); it billows along +x, the way the ship faces.
  const geo = new THREE.PlaneGeometry(w, h, 6, 5);
  geo.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return { mesh, base: Float32Array.from(geo.attributes.position!.array), w, h };
}

/** Bends a sail: `belly` pushes the middle forward, `flap` ripples the cloth (most at the free edges). */
function shape(c: Cloth, belly: number, flap: number, t: number, seed: number) {
  const pos = c.mesh.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = c.base[i * 3 + 1]!;
    const z = c.base[i * 3 + 2]!;
    const u = (z / c.w) * 2; // -1..1 across
    const v = y / c.h + 0.5; // 0 bottom .. 1 top
    const bulge = (1 - u * u) * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1));
    const edge = 0.3 + Math.abs(u) * 0.7;
    const ripple = Math.sin(t * 11 + u * 6 + v * 3 + seed) * Math.sin(t * 7.3 + v * 5 + seed) * edge;
    pos.setX(i, c.base[i * 3]! + bulge * belly + ripple * flap);
  }
  pos.needsUpdate = true;
  c.mesh.geometry.computeVertexNormals();
}

export interface Rig {
  /** Add to the ship group (positions are in the ship's own frame). */
  object: THREE.Group;
  /** The hull group to heel; set by the caller. */
  update(t: number, heading: number, speed: number): { heel: number };
}

export function createRig(color: string, seed: number): Rig {
  const object = new THREE.Group();
  const sailMat = new THREE.MeshStandardMaterial({
    color: '#f4ebd0',
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const yard = new THREE.Group(); // swings round the mast
  yard.position.set(0.02, 0, 0);
  const top = cloth(0.2, 0.15, sailMat);
  top.mesh.position.y = 0.3;
  const low = cloth(0.24, 0.1, sailMat);
  low.mesh.position.y = 0.16;
  yard.add(top.mesh, low.mesh);
  object.add(yard);

  const flagGeo = new THREE.PlaneGeometry(0.09, 0.025, 6, 1);
  flagGeo.translate(0.045, 0, 0);
  const flagBase = Float32Array.from(flagGeo.attributes.position!.array);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }));
  flag.position.set(0.02, 0.43, 0);
  object.add(flag);

  const wakeMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const wakeGeo = new THREE.BufferGeometry();
  wakeGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.2, 0, 0.06, -0.2, 0, -0.06, -0.75, 0, 0.2, -0.75, 0, -0.2], 3),
  );
  wakeGeo.setIndex([0, 2, 1, 1, 2, 3]);
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.position.y = -0.015;
  object.add(wake);

  return {
    object,
    update(t, heading, speed) {
      const wind = windAt(t);
      // the wind's direction relative to the bow: 0 = straight from behind (pushing), π = head-on
      let rel = wind.dir - heading;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const push = Math.cos(rel); // 1 behind, -1 ahead
      const across = Math.sin(rel);
      // square sails are braced round to catch a wind from the side
      yard.rotation.y = THREE.MathUtils.clamp(-rel * 0.45, -0.6, 0.6);
      const belly = 0.05 * wind.strength * Math.max(0.15, push);
      const flap = 0.004 + 0.012 * wind.strength * Math.max(0, -push) + 0.003 * wind.strength;
      shape(top, belly, flap, t, seed);
      shape(low, belly * 1.1, flap, t, seed + 2);
      // pennant: streams downwind in the ship's frame and ripples
      flag.rotation.y = rel + Math.PI;
      const fp = flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) {
        const x = flagBase[i * 3]!;
        fp.setZ(i, Math.sin(t * 14 + x * 70 + seed) * x * 0.25 * (0.4 + wind.strength));
      }
      fp.needsUpdate = true;
      wakeMat.opacity = Math.min(0.4, Math.abs(speed) * 9) * (0.8 + Math.sin(t * 3 + seed) * 0.2);
      wake.scale.set(1, 1, 0.8 + Math.abs(speed) * 6);
      return { heel: across * wind.strength * 0.16 };
    },
  };
}
