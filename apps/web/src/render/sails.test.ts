import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createRig, windAt } from './sails';

const sailBulge = (rig: ReturnType<typeof createRig>) => {
  let max = 0;
  rig.object.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry) {
      const p = o.geometry.attributes.position!;
      for (let i = 0; i < p.count; i++) if (Number.isNaN(p.getX(i))) throw new Error('NaN in sail');
    }
  });
  const sail = rig.object.children[0]!.children[0] as THREE.Mesh;
  const p = sail.geometry.attributes.position!;
  for (let i = 0; i < p.count; i++) max = Math.max(max, p.getX(i));
  return max;
};

describe('sailing ships', () => {
  it('the wind stays gentle and in range over a long game', () => {
    for (let t = 0; t < 7200; t += 7.3) {
      const w = windAt(t);
      expect(w.strength).toBeGreaterThanOrEqual(0.15);
      expect(w.strength).toBeLessThanOrEqual(1);
      expect(Number.isFinite(w.dir)).toBe(true);
    }
  });

  it('sails fill more with the wind behind than with it ahead', () => {
    const t = 100;
    const { dir } = windAt(t);
    const behind = createRig('#c0392b', 1);
    behind.update(t, dir, 0.03);
    const ahead = createRig('#c0392b', 1);
    ahead.update(t, dir + Math.PI, 0.03);
    expect(sailBulge(behind)).toBeGreaterThan(sailBulge(ahead));
  });

  it('a side wind heels the ship, a wind from behind barely does', () => {
    const t = 50;
    const { dir } = windAt(t);
    const side = Math.abs(createRig('#fff', 2).update(t, dir - Math.PI / 2, 0.03).heel);
    const back = Math.abs(createRig('#fff', 2).update(t, dir, 0.03).heel);
    expect(side).toBeGreaterThan(0.02);
    expect(back).toBeLessThan(0.001);
  });
});
