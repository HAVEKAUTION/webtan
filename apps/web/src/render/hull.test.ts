import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BOW, STERN, deckGeom, hullBand, section } from './hull';

function faces(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position');
  const out: { n: THREE.Vector3; c: THREE.Vector3; area: number }[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    const area = n.length() / 2;
    out.push({ n: n.normalize(), c: new THREE.Vector3().add(a).add(b).add(c).divideScalar(3), area });
  }
  return out.filter((f) => f.area > 1e-7);
}

describe('boat hull (owner 2026-12-05: more boat-like ships)', () => {
  it('the hull faces outward everywhere, so it never shows holes', () => {
    for (const f of faces(hullBand(0, Math.PI))) {
      if (f.c.x < STERN + 1e-4) {
        expect(f.n.x).toBeLessThan(0); // transom faces aft
        continue;
      }
      const { top, keel } = section((f.c.x - STERN) / (BOW - STERN));
      const out = new THREE.Vector3(0, f.c.y - (top + keel) / 2, f.c.z);
      expect(f.n.dot(out)).toBeGreaterThan(-1e-6);
    }
  });

  it('the deck and bulwarks face up or inward', () => {
    for (const f of faces(deckGeom())) {
      const up = f.n.y > 0.3;
      const inward = Math.abs(f.c.z) > 1e-4 && Math.sign(f.n.z) === -Math.sign(f.c.z);
      const forward = f.n.x > 0.5; // inside of the transom
      expect(up || inward || forward).toBe(true);
    }
  });

  it('the bow rises and narrows to a stem; the stern is square', () => {
    const mid = section(0.45);
    const bow = section(1);
    const stern = section(0);
    expect(bow.beam).toBeLessThan(mid.beam * 0.1);
    expect(bow.top).toBeGreaterThan(mid.top);
    expect(bow.keel).toBeGreaterThan(mid.keel);
    expect(stern.beam).toBeGreaterThan(mid.beam * 0.7);
  });
});
