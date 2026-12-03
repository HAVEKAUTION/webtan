import { describe, expect, it } from 'vitest';
import { callShip, keepApart, newShip, stepShip, type Sea } from './shipNav';

function rand(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

const sea: Sea = {
  island: 5,
  clear: 1.3,
  outMin: 1.5,
  outMax: 4,
  harbours: [
    { port: 0, ang: 0.3, rad: 5.6 },
    { port: 1, ang: 2.4, rad: 5.6 },
    { port: 2, ang: -2.2, rad: 5.6 },
  ],
};

describe('ships (owner 2026-12-01: stop endless circling, sail in on a harbour trade)', () => {
  it('a harbour trade brings the nearest ship in, round the island, and it ties up', () => {
    const r = rand(1);
    const ships = [newShip(sea, r), newShip(sea, r), newShip(sea, r)];
    const i = callShip(ships, sea, 1);
    expect(i).toBeGreaterThanOrEqual(0);
    const s = ships[i]!;
    const loaded = s.loaded;
    let arrived = -1;
    for (let k = 0; k < 2400 && arrived < 0; k++) {
      stepShip(s, sea, 1 / 20, 1, r);
      // never inside the island while still going round
      const away = Math.abs(((s.ang - 2.4 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * s.rad;
      if (away > 1.3) expect(s.rad).toBeGreaterThanOrEqual(sea.island + sea.clear - 1e-6);
      if (s.wait > 0) arrived = k;
    }
    expect(arrived).toBeGreaterThan(0); // within two minutes
    expect(s.loaded).toBe(!loaded); // picked up or delivered
    expect(s.speed).toBe(0);
  });

  it('a second call to the same harbour does not send another ship', () => {
    const r = rand(2);
    const ships = [newShip(sea, r), newShip(sea, r)];
    expect(callShip(ships, sea, 0)).toBeGreaterThanOrEqual(0);
    expect(callShip(ships, sea, 0)).toBe(-1);
    expect(callShip(ships, sea, 99)).toBe(-1); // no such harbour
  });

  it('left alone, ships wander rather than circle', () => {
    const r = rand(3);
    const s = newShip(sea, r);
    const rads = new Set<number>();
    let stops = 0;
    for (let k = 0; k < 20 * 600; k++) {
      const before = s.wait;
      stepShip(s, sea, 1 / 20, 1, r);
      if (before <= 0 && s.wait > 0) stops++;
      if (k % 200 === 0) rads.add(Math.round(s.rad * 2));
    }
    expect(rads.size).toBeGreaterThan(2); // its distance from the island changes
    expect(stops).toBeGreaterThan(0); // and it calls at a harbour now and then
  });
  it('ships never sail through each other, even when all are called to the same harbours (owner 2026-12-02)', () => {
    const r = rand(9);
    const ships = [newShip(sea, r), newShip(sea, r), newShip(sea, r)];
    const taken = (port: number) => ships.some((o) => o.target.harbour === port);
    let closest = Infinity;
    for (let f = 0; f < 6000; f++) {
      if (f % 400 === 0) callShip(ships, sea, (f / 400) % 3);
      for (const s of ships) stepShip(s, sea, 1 / 30, 1, r, taken);
      keepApart(ships, sea, 1.5);
      for (let i = 0; i < 3; i++)
        for (let j = i + 1; j < 3; j++) {
          const a = ships[i]!;
          const b = ships[j]!;
          const d = Math.hypot(
            Math.cos(a.ang) * a.rad - Math.cos(b.ang) * b.rad,
            Math.sin(a.ang) * a.rad - Math.sin(b.ang) * b.rad,
          );
          if (f > 0) closest = Math.min(closest, d);
        }
    }
    expect(closest).toBeGreaterThan(1.4);
  });

  it('ships sail bow first and turn in arcs, never sliding sideways or spinning on the spot (owner 2026-12-05)', () => {
    const r = rand(5);
    const s = newShip(sea, r);
    callShip([s], sea, 2);
    let sideways = 0;
    let moves = 0;
    for (let k = 0; k < 20 * 300; k++) {
      const x0 = Math.cos(s.ang) * s.rad;
      const z0 = Math.sin(s.ang) * s.rad;
      const h0 = s.heading;
      stepShip(s, sea, 1 / 20, 1, r);
      expect(Math.abs(s.heading - h0)).toBeLessThanOrEqual(0.75 / 20 + 1e-9); // the rudder's limit
      const dx = Math.cos(s.ang) * s.rad - x0;
      const dz = Math.sin(s.ang) * s.rad - z0;
      if (s.speed < 0.05) continue; // creeping round to leave a harbour
      moves++;
      const dir = Math.atan2(-dz, dx);
      const off = Math.abs(Math.atan2(Math.sin(dir - s.heading), Math.cos(dir - s.heading)));
      if (off > 0.05) sideways++;
    }
    expect(moves).toBeGreaterThan(100);
    expect(sideways / moves).toBeLessThan(0.02); // only when nudged off the island's shallows
  });
});
