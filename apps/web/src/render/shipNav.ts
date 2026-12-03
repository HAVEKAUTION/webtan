/**
 * Where the ships go (owner 2026-12-01: "ships endlessly circling"; idea: on a harbour trade a ship sails in and
 * picks up or delivers the goods). Each ship sails from place to place: out to open water, or in to a harbour where
 * it ties up for a while and loads or unloads its cargo. A harbour trade calls the nearest free ship to that
 * harbour. Ships go round the island, never across it: they keep out at sea until they are level with where they
 * are going, then turn in.
 *
 * Plain numbers, no Three.js, so it is tested on its own (shipNav.test.ts). Positions are relative to the island's
 * centre: angle (radians) and distance.
 */

export interface Spot {
  ang: number;
  rad: number;
}

export interface Harbour extends Spot {
  /** Index into the board's ports. */
  port: number;
  /** Which way a ship lies when tied up (rotation.y), in line with the pier; turned to while waiting. */
  heading?: number;
}

export interface ShipNav extends Spot {
  /** Bow direction in the scene: rotation.y (bow is local +x). */
  heading: number;
  /** Current speed (scene units a second); 0 when tied up. */
  speed: number;
  /** Rate of turn (radians a second, + to port); the hull heels with it. */
  turn: number;
  target: Spot & { harbour: number | null; called: boolean };
  /** Seconds left tied up at a harbour. */
  wait: number;
  /** Carrying goods (crates on deck). */
  loaded: boolean;
}

export interface Sea {
  /** Island radius: ships stay at least `clear` beyond it while going round. */
  island: number;
  clear: number;
  /** How far out open-water spots are (beyond the island). */
  outMin: number;
  outMax: number;
  harbours: Harbour[];
}

const TAU = Math.PI * 2;
/** Shortest signed angle from a to b. */
export const angleTo = (a: number, b: number) => ((((b - a) % TAU) + TAU * 1.5) % TAU) - Math.PI;

export function openWater(sea: Sea, rand: () => number) {
  return {
    ang: rand() * TAU,
    rad: sea.island + sea.outMin + rand() * (sea.outMax - sea.outMin),
    harbour: null,
    called: false,
  };
}

/** Somewhere new to go: mostly open water, sometimes a harbour visit of its own. */
function nextTarget(
  sea: Sea,
  rand: () => number,
  from: ShipNav,
  taken: (port: number) => boolean,
): ShipNav['target'] {
  if (sea.harbours.length && rand() < 0.3) {
    const h = sea.harbours[Math.floor(rand() * sea.harbours.length)]!;
    // never to a harbour another ship is tied up at or making for (they would sit on top of each other)
    if (h.port !== from.target.harbour && !taken(h.port))
      return { ang: h.ang, rad: h.rad, harbour: h.port, called: false };
  }
  return openWater(sea, rand);
}

export function newShip(sea: Sea, rand: () => number): ShipNav {
  const ship: ShipNav = {
    ang: rand() * TAU,
    rad: sea.island + sea.clear + rand() * 1.5,
    heading: 0,
    speed: 0,
    turn: 0,
    target: openWater(sea, rand),
    wait: 0,
    loaded: rand() < 0.5,
  };
  ship.heading = -(ship.ang + Math.PI / 2);
  return ship;
}

/** Send the nearest ship that isn't already on a call to harbour `port`. Returns the ship's index, or -1. */
export function callShip(ships: ShipNav[], sea: Sea, port: number): number {
  const h = sea.harbours.find((x) => x.port === port);
  if (!h) return -1;
  if (ships.some((s) => s.target.harbour === port && s.target.called)) return -1; // one is already coming
  const moored = ships.findIndex((s) => s.target.harbour === port && s.wait > 0);
  if (moored >= 0) {
    // one is tied up there already: it handles these goods too
    ships[moored]!.wait = 7;
    ships[moored]!.loaded = !ships[moored]!.loaded;
    return moored;
  }
  let best = -1;
  let bestD = Infinity;
  ships.forEach((s, i) => {
    if (s.target.called) return;
    const d = Math.abs(angleTo(s.ang, h.ang)) * s.rad + Math.abs(s.rad - h.rad);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  if (best < 0) return -1;
  const s = ships[best]!;
  s.target = { ang: h.ang, rad: h.rad, harbour: port, called: true };
  s.wait = 0;
  return best;
}

/** Rudder: the fastest a ship turns at full way (radians a second). Gives a turning circle of about half a hull. */
const TURN_RATE = 0.75;
/** How far ahead along its route a ship steers for. */
const LOOK = 0.9;

/**
 * The point a ship steers for: a little way along its route (round the island at a safe distance, then in to the
 * target). Same route as before; the ship now sails toward this point bow first instead of sliding along the route.
 */
function aimPoint(s: ShipNav, sea: Sea): { x: number; z: number } {
  const dAng = angleTo(s.ang, s.target.ang);
  const along = Math.abs(dAng) * s.rad;
  // a little outside the clear water, so the chord it steers along never dips into it
  const cruise = Math.max(s.target.rad, sea.island + sea.clear + 0.2);
  const wantRad = along > 1.2 ? cruise : s.target.rad;
  const rad = s.rad + Math.sign(wantRad - s.rad) * Math.min(Math.abs(wantRad - s.rad), LOOK * 0.7);
  const ang = s.ang + Math.sign(dAng) * Math.min(Math.abs(dAng), LOOK / Math.max(0.5, s.rad));
  return { x: Math.cos(ang) * rad, z: Math.sin(ang) * rad };
}

/**
 * Move one ship on by dt seconds. `pace` scales speed (the wind). Ships sail like boats (owner 2026-12-05): always
 * bow first, the rudder turning them at a limited rate so they carve arcs, slowing for sharp turns and as they come
 * alongside, and swinging round gently to leave a harbour. `turn` records the rate of turn, for the heel.
 */
export function stepShip(
  s: ShipNav,
  sea: Sea,
  dt: number,
  pace: number,
  rand: () => number,
  taken: (port: number) => boolean = () => false,
) {
  if (s.wait > 0) {
    s.wait -= dt;
    s.speed = 0;
    s.turn = 0;
    const lie = sea.harbours.find((h) => h.port === s.target.harbour)?.heading;
    if (lie !== undefined) {
      const d = Math.max(-0.5 * dt, Math.min(0.5 * dt, angleTo(s.heading, lie)));
      s.heading += d;
    }
    if (s.wait <= 0) s.target = nextTarget(sea, rand, s, taken);
    return;
  }
  const x0 = Math.cos(s.ang) * s.rad;
  const z0 = Math.sin(s.ang) * s.rad;
  const tx = Math.cos(s.target.ang) * s.target.rad;
  const tz = Math.sin(s.target.ang) * s.target.rad;
  const dist = Math.hypot(tx - x0, tz - z0);
  const aim = aimPoint(s, sea);
  const want = Math.atan2(-(aim.z - z0), aim.x - x0);
  const err = angleTo(s.heading, want);
  // way on: full speed when lined up, easing off for a sharp turn and when coming alongside
  const ease = Math.min(1, 0.2 + dist / 1.4);
  const lined = Math.max(0.06, 0.3 + 0.7 * Math.cos(err)); // facing away: barely creeping while it swings round
  const v = 0.32 * pace * ease * lined;
  // the rudder bites harder with way on, but a ship barely moving can still swing round slowly
  const rate = TURN_RATE * (0.45 + 0.55 * Math.min(1, v / 0.3));
  const turned = Math.max(-rate * dt, Math.min(rate * dt, err));
  s.heading += turned;
  s.turn = dt > 0 ? turned / dt : 0;
  const x = x0 + Math.cos(s.heading) * v * dt;
  const z = z0 - Math.sin(s.heading) * v * dt;
  s.ang = Math.atan2(z, x);
  let rad = Math.hypot(x, z);
  // never cut inside the island's clear water while still going round; a ship leaving a harbour (already inside
  // it) swings round freely, but never onto the shore
  const along = Math.abs(angleTo(s.ang, s.target.ang)) * rad;
  if (along > 1.3 && s.rad >= sea.island + sea.clear) rad = Math.max(rad, sea.island + sea.clear);
  rad = Math.max(rad, Math.min(s.rad, sea.island + 0.45));
  s.rad = rad;
  s.speed = v;
  if (Math.hypot(tx - Math.cos(s.ang) * s.rad, tz - Math.sin(s.ang) * s.rad) < 0.1) {
    if (s.target.harbour !== null) {
      s.wait = s.target.called ? 7 : 4 + rand() * 4;
      s.speed = 0;
      s.turn = 0;
      s.loaded = !s.loaded; // picks up or delivers the goods
      s.target = { ...s.target, called: false };
    } else s.target = nextTarget(sea, rand, s, taken);
  }
}

/**
 * Ships never sail through each other (owner 2026-12-02). Any two closer than `gap` (centre to centre) are eased
 * apart along the line between them; a ship tied up at a harbour stays put and the other gives way. A push never
 * takes a ship in toward the island past where it already was, so it can't be shoved ashore.
 */
export function keepApart(ships: ShipNav[], sea: Sea, gap: number) {
  for (let i = 0; i < ships.length; i++)
    for (let j = i + 1; j < ships.length; j++) {
      const a = ships[i]!;
      const b = ships[j]!;
      const ax = Math.cos(a.ang) * a.rad;
      const az = Math.sin(a.ang) * a.rad;
      const bx = Math.cos(b.ang) * b.rad;
      const bz = Math.sin(b.ang) * b.rad;
      let dx = bx - ax;
      let dz = bz - az;
      let d = Math.hypot(dx, dz);
      if (d >= gap) continue;
      if (d < 1e-6) {
        // exactly on top of each other: split them sideways
        dx = -Math.sin(a.ang);
        dz = Math.cos(a.ang);
        d = 1;
      }
      const ux = dx / d;
      const uz = dz / d;
      const over = gap - Math.min(d, gap);
      const aFixed = a.wait > 0;
      const bFixed = b.wait > 0;
      if (aFixed && bFixed) continue;
      const shareA = aFixed ? 0 : bFixed ? 1 : 0.5;
      const shareB = 1 - shareA;
      move(a, sea, ax - ux * over * shareA, az - uz * over * shareA);
      move(b, sea, bx + ux * over * shareB, bz + uz * over * shareB);
    }
}

function move(s: ShipNav, sea: Sea, x: number, z: number) {
  const rad = Math.hypot(x, z);
  s.ang = Math.atan2(z, x);
  // pushed inward only as far as open water allows (or not at all if it was already closer in)
  s.rad = Math.max(rad, Math.min(s.rad, sea.island + sea.clear));
}
