import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SIDE_VALUES, faceUp, relabel, sideUp } from './dice3d';

const NORMALS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

describe('dice tossed onto the board (owner 2026-12-02)', () => {
  it('every die settles with the rolled face on top, whatever way it is turned', () => {
    for (let v = 1; v <= 6; v++) {
      const side = SIDE_VALUES.indexOf(v);
      const n = new THREE.Vector3(...NORMALS[side]!);
      const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v * 1.3);
      n.applyQuaternion(yaw.multiply(faceUp(v)));
      expect(n.y).toBeCloseTo(1, 6);
    }
  });
  it('opposite faces add up to 7, like real dice', () => {
    for (let i = 0; i < 6; i += 2) expect(SIDE_VALUES[i]! + SIDE_VALUES[i + 1]!).toBe(7);
  });
  it('whatever way a die lands after the physics, relabelling puts the rolled number on top (owner 2026-12-02)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * Math.PI * 2;
    for (let k = 0; k < 200; k++) {
      // a random landing: one face roughly up, turned any way
      const landed = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(), rnd(), rnd()));
      const side = sideUp(landed);
      for (let v = 1; v <= 6; v++) {
        const shown = landed.clone().multiply(relabel(side, v));
        const n = new THREE.Vector3(...NORMALS[SIDE_VALUES.indexOf(v)]!).applyQuaternion(shown);
        // the rolled face points the same way as the side that landed up
        const up = new THREE.Vector3(...NORMALS[side]!).applyQuaternion(landed);
        expect(n.distanceTo(up)).toBeLessThan(1e-6);
      }
    }
  });
});
