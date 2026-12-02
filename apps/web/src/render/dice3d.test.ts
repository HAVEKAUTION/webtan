import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SIDE_VALUES, bounce, faceUp } from './dice3d';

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
  it('the toss drops from the top and ends resting on the board', () => {
    expect(bounce(0)).toBe(1);
    expect(bounce(1)).toBe(0);
    for (let k = 0; k <= 1; k += 0.01) expect(bounce(k)).toBeGreaterThanOrEqual(0);
  });
});
