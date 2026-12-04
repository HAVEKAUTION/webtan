/** Map definition format (BOARD_GEOMETRY.md "Map definition format"). */
import type { PortType, Terrain } from '../types';

export interface MapHexDef {
  q: number;
  r: number;
  terrain: Terrain | 'random';
  /** Omitted for desert. 'random' asks the resolver to place one. */
  number?: number | 'random';
}

export interface MapPortDef {
  /** A land hex on the coast. */
  q: number;
  r: number;
  /** Direction index (0..5, E clockwise) from that hex toward the sea. */
  dir: number;
  type: PortType | 'random';
}

export interface MapDef {
  id: string;
  name: string;
  hexes: MapHexDef[];
  ports: MapPortDef[];
  /** Optional; default = first desert, or off-board if none (RULES §3.4). */
  robber?: { q: number; r: number };
}

/** A map with every 'random' field filled in. This is what a GameLog stores. */
export interface ResolvedMapHex {
  q: number;
  r: number;
  terrain: Terrain;
  number?: number;
}
export interface ResolvedMapPort {
  q: number;
  r: number;
  dir: number;
  type: PortType;
}
export interface ResolvedMapDef {
  id: string;
  name: string;
  hexes: ResolvedMapHex[];
  ports: ResolvedMapPort[];
  robber?: { q: number; r: number };
}

export type NumberPlacement = 'randomConstrained' | 'classicSpiral' | 'fullyRandom';
/** 'spread' (D213): balanced numbers and the same terrain kept apart as far as the tile mix allows. */
export type MapKind = 'classic' | 'spread' | NumberPlacement | `shelf:${string}`;
