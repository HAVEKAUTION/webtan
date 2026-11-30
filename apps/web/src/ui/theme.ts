/** Visual constants for the 2D board and HUD (ART_DIRECTION.md palette). No magic colours elsewhere. */
import type { DevCard, PortType, Resource, Terrain } from '@webtan/engine';

export const THEME = {
  terrain: {
    forest: '#2F6B3A',
    pasture: '#8CC152',
    fields: '#E8C14A',
    hills: '#C4683F',
    mountains: '#8A8F98',
    desert: '#E3D3A3',
  } satisfies Record<Terrain, string>,
  oceanDeep: '#1E5F74',
  oceanShallow: '#3E9AA8',
  sand: '#E9D9A6',
  tokenCream: '#F4EBD0',
  tokenRed: '#C0392B',
  ink: '#3a2a1c',
  players: ['#D64541', '#2E6FD8', '#F08A24', '#F2F2F2'],
  playerInk: ['#fff', '#fff', '#fff', '#3a2a1c'],
  highlight: '#fff6a8',
};

export const RESOURCE_NAME: Record<Resource, string> = {
  lumber: 'Lumber',
  brick: 'Brick',
  wool: 'Wool',
  grain: 'Grain',
  ore: 'Ore',
};

/** Temporary emoji icons; replaced by our own SVG icons in M5. */
export const RESOURCE_ICON: Record<Resource, string> = {
  lumber: '🌲',
  brick: '🧱',
  wool: '🐑',
  grain: '🌾',
  ore: '⛰️',
};

export const RESOURCE_COLOR: Record<Resource, string> = {
  lumber: THEME.terrain.forest,
  brick: THEME.terrain.hills,
  wool: THEME.terrain.pasture,
  grain: THEME.terrain.fields,
  ore: THEME.terrain.mountains,
};

export const DEV_NAME: Record<DevCard, string> = {
  knight: 'Knight',
  roadBuilding: 'Road Building',
  yearOfPlenty: 'Year of Plenty',
  monopoly: 'Monopoly',
  victoryPoint: 'Victory Point',
};

export const DEV_HELP: Record<DevCard, string> = {
  knight: 'Move the robber and steal a card. Counts toward Largest Army.',
  roadBuilding: 'Place 2 roads for free.',
  yearOfPlenty: 'Take any 2 resources from the bank.',
  monopoly: 'Name a resource: every opponent gives you all of theirs.',
  victoryPoint: 'Worth 1 victory point (kept secret).',
};

export function portLabel(t: PortType): string {
  return t === 'any' ? '3:1' : `2:1 ${RESOURCE_ICON[t]}`;
}

export function playerColor(i: number): string {
  return THEME.players[i % THEME.players.length]!;
}
