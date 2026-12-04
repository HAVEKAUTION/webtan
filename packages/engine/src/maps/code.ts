/**
 * Map codes (custom matches item 1, D212): a short text that holds a whole board (tiles, numbers, harbours, the
 * robber's start), so a board can be shared, replayed and raced on any table. The code is self-contained: it
 * works offline and never depends on the random generator, so old codes keep their board forever.
 *
 * Layout (bits, most significant first): version (3) = 1, shape (2: 0 own shape, 1 standard 19, 2 large 30);
 * an own shape lists its hexes (count 6, then q and r 4 bits each, offset 8); then per hex, in (r, q) order,
 * terrain (3) and number (4: 0 none, else 1 + index in NUMBERS); harbours: on a preset shape with the usual
 * harbour spots, flag 1 + one type (3) per spot; else flag 0, count (5), then hex index (6), direction (3) and
 * type (3); robber: flag (1) + hex index (6). Written in Crockford base 32 with one check character.
 */
import type { PortType, Terrain } from '../types';
import { RESOURCES, TERRAINS } from '../types';
import { LARGE_SHAPE, largePortSlots } from './large';
import { STANDARD_SHAPE, standardPortSlots } from './standard';
import type { ResolvedMapDef, ResolvedMapHex, ResolvedMapPort } from './types';
import { validateMap } from './validate';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const NUMBERS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12] as const;
const PORT_TYPES: readonly PortType[] = ['any', ...RESOURCES];
const VERSION = 1;

type Spot = { q: number; r: number };
const byRQ = (a: Spot, b: Spot) => a.r - b.r || a.q - b.q;
const sameSpots = (a: readonly Spot[], b: readonly Spot[]) =>
  a.length === b.length && a.every((h, i) => h.q === b[i]!.q && h.r === b[i]!.r);
type Slot = Spot & { dir: number };
const bySlot = (a: Slot, b: Slot) => byRQ(a, b) || a.dir - b.dir;

const PRESETS: { shape: Spot[]; ports: Slot[] }[] = [
  { shape: [...STANDARD_SHAPE].sort(byRQ), ports: standardPortSlots().sort(bySlot) },
  { shape: [...LARGE_SHAPE].sort(byRQ), ports: largePortSlots().sort(bySlot) },
];

class Bits {
  bits: number[] = [];
  put(value: number, width: number) {
    for (let i = width - 1; i >= 0; i--) this.bits.push((value >> i) & 1);
  }
}
class Reader {
  private i = 0;
  constructor(private bits: number[]) {}
  take(width: number): number {
    if (this.i + width > this.bits.length) throw new Error('short');
    let v = 0;
    for (let k = 0; k < width; k++) v = (v << 1) | this.bits[this.i++]!;
    return v;
  }
}

function check(values: number[]): number {
  let sum = 0;
  values.forEach((v, i) => (sum = (sum + v * (2 * (i % 8) + 1)) % 32));
  return sum;
}

/** The board's code, in groups of five for reading aloud (e.g. "1A2B3-C4D5E-..."). */
export function encodeMap(map: ResolvedMapDef): string {
  const hexes = [...map.hexes].sort(byRQ);
  const preset = PRESETS.findIndex((p) => sameSpots(p.shape, hexes));
  const out = new Bits();
  out.put(VERSION, 3);
  out.put(preset + 1, 2);
  if (preset < 0) {
    out.put(hexes.length, 6);
    for (const h of hexes) {
      out.put(h.q + 8, 4);
      out.put(h.r + 8, 4);
    }
  }
  for (const h of hexes) {
    out.put(TERRAINS.indexOf(h.terrain), 3);
    out.put(h.number === undefined ? 0 : NUMBERS.indexOf(h.number as (typeof NUMBERS)[number]) + 1, 4);
  }
  const ports = [...map.ports].sort(bySlot);
  const presetPorts = preset >= 0 && sameSlots(PRESETS[preset]!.ports, ports);
  out.put(presetPorts ? 1 : 0, 1);
  if (!presetPorts) out.put(ports.length, 5);
  const index = (s: Spot) => hexes.findIndex((h) => h.q === s.q && h.r === s.r);
  for (const p of ports) {
    if (!presetPorts) {
      out.put(index(p), 6);
      out.put(p.dir, 3);
    }
    out.put(PORT_TYPES.indexOf(p.type), 3);
  }
  out.put(map.robber ? 1 : 0, 1);
  if (map.robber) out.put(index(map.robber), 6);
  while (out.bits.length % 5) out.bits.push(0);
  const values: number[] = [];
  for (let i = 0; i < out.bits.length; i += 5) values.push(new Reader(out.bits.slice(i, i + 5)).take(5));
  values.push(check(values));
  const text = values.map((v) => ALPHABET[v]).join('');
  return text.match(/.{1,5}/g)!.join('-');
}

function sameSlots(a: readonly Slot[], b: readonly Slot[]) {
  return (
    a.length === b.length && a.every((s, i) => s.q === b[i]!.q && s.r === b[i]!.r && s.dir === b[i]!.dir)
  );
}

/** Reads a code typed or pasted by a person; null when it isn't a valid board. Forgiving about case, dashes, O/I/L. */
export function decodeMap(code: string): ResolvedMapDef | null {
  const clean = code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (clean.length < 4 || clean.length > 400) return null;
  const values = [...clean].map((c) => ALPHABET.indexOf(c));
  if (values.some((v) => v < 0)) return null;
  const sum = values.pop()!;
  if (check(values) !== sum) return null;
  const bits: number[] = [];
  for (const v of values) for (let i = 4; i >= 0; i--) bits.push((v >> i) & 1);
  try {
    const r = new Reader(bits);
    if (r.take(3) !== VERSION) return null;
    const shapeId = r.take(2) - 1;
    if (shapeId > 1) return null;
    let spots: Spot[];
    if (shapeId < 0) {
      const n = r.take(6);
      spots = Array.from({ length: n }, () => ({ q: r.take(4) - 8, r: r.take(4) - 8 }));
    } else spots = PRESETS[shapeId]!.shape;
    const hexes: ResolvedMapHex[] = spots.map((s) => {
      const terrain = TERRAINS[r.take(3)] as Terrain | undefined;
      const n = r.take(4);
      if (!terrain || n > NUMBERS.length) throw new Error('bad hex');
      return n === 0 ? { q: s.q, r: s.r, terrain } : { q: s.q, r: s.r, terrain, number: NUMBERS[n - 1]! };
    });
    const presetPorts = r.take(1) === 1;
    if (presetPorts && shapeId < 0) return null;
    // a preset lists one type per known spot; an own layout writes each harbour's spot, side and type together
    const readType = () => {
      const type = PORT_TYPES[r.take(3)];
      if (!type) throw new Error('bad port type');
      return type;
    };
    const ports: ResolvedMapPort[] = presetPorts
      ? PRESETS[shapeId]!.ports.map((s) => ({ q: s.q, r: s.r, dir: s.dir, type: readType() }))
      : Array.from({ length: r.take(5) }, () => {
          const h = spots[r.take(6)];
          const dir = r.take(3);
          if (!h || dir > 5) throw new Error('bad port');
          return { q: h.q, r: h.r, dir, type: readType() };
        });
    let robber: Spot | undefined;
    if (r.take(1) === 1) {
      const h = spots[r.take(6)];
      if (!h) return null;
      robber = { q: h.q, r: h.r };
    }
    const tidy = clean.match(/.{1,5}/g)!.join('-');
    const map: ResolvedMapDef = {
      id: `code-${tidy}`,
      name: 'Shared board',
      hexes,
      ports,
      ...(robber ? { robber } : {}),
    };
    return validateMap(map).ok ? map : null;
  } catch {
    return null;
  }
}

/** True when two boards are the same island (same tiles, numbers, harbours, robber), whatever their order or names. */
export function sameBoard(a: ResolvedMapDef, b: ResolvedMapDef): boolean {
  return encodeMap(a) === encodeMap(b);
}
