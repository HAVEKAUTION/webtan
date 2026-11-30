/**
 * Spoken names for board spots, so the flat board can be played with the keyboard and a screen reader:
 * "Corner touching Forest 6, Hills 8 (harbour 3:1)". Pure, so it is tested.
 */
import type { PlayerView } from '@webtan/engine';
import { TERRAIN_NAME } from './explain';
import { RESOURCE_NAME } from './theme';

function hexName(view: PlayerView, h: number): string {
  const hex = view.board.hexes[h]!;
  const name = TERRAIN_NAME[hex.terrain] ?? hex.terrain;
  return hex.number ? `${name} ${hex.number}` : name;
}

function list(view: PlayerView, hexes: readonly number[]): string {
  return hexes.length ? hexes.map((h) => hexName(view, h)).join(', ') : 'the sea';
}

export function vertexLabel(view: PlayerView, v: number): string {
  const port = view.board.vertexPort[v];
  const harbour = port ? ` (harbour ${port === 'any' ? '3:1' : `2:1 ${RESOURCE_NAME[port]}`})` : '';
  return `Corner touching ${list(view, view.board.topology.vertexHexes[v]!)}${harbour}`;
}

export function edgeLabel(view: PlayerView, e: number): string {
  const hexes = view.board.topology.edgeHexes[e]!;
  return hexes.length === 1
    ? `Coast edge of ${hexName(view, hexes[0]!)}`
    : `Edge between ${list(view, hexes)}`;
}

export function hexLabel(view: PlayerView, h: number): string {
  return `Tile ${hexName(view, h)}`;
}

/** Props that make an SVG target act as a button for the keyboard and screen readers. */
export function asButton(label: string, act: () => void) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onKeyDown: (ev: { key: string; preventDefault: () => void }) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        act();
      }
    },
  } as const;
}
