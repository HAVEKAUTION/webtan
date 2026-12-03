/** Visual constants for the 2D board and HUD (ART_DIRECTION.md palette). No magic colours elsewhere. */
import type { DevCard, Resource, Terrain } from '@webtan/engine';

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
  /** Player colour choices, in PLAYER_COLOR_NAMES order (protocol): Red, Blue, Orange, White, Purple, Pink, Black,
   * Yellow, Green, Teal, Brown, Lime. */
  players: [
    '#D64541',
    '#2E6FD8',
    '#F08A24',
    '#F2F2F2',
    '#8E4FC4',
    '#E8649E',
    '#34302d',
    '#F5CF1F',
    '#2E9B4A',
    '#17A6B3',
    '#8A5A2E',
    '#A8D93D',
  ],
  playerInk: [
    '#fff',
    '#fff',
    '#fff',
    '#3a2a1c',
    '#fff',
    '#fff',
    '#fff',
    '#3a2a1c',
    '#fff',
    '#fff',
    '#fff',
    '#3a2a1c',
  ],
  highlight: '#fff6a8',
  /** Corners you can't build on (beginner tips): a dark ink cross on cream, unlike any player colour. */
  blocked: '#4a3524',
  /** The dice tossed onto the board (dice3d.ts): ivory with ink pips, a red one. */
  dice: { body: '#f6efe0', edge: '#d9ccb0', pip: '#2a2018', one: '#b3202a' },
  /**
   * The 3D world's light and sea (render/scene.ts, render/water.ts), gathered here for the visual review
   * (audit 00-overview 5.1): change the mood of the whole board from one place.
   */
  world: {
    sky: '#0d3442',
    skyLight: '#d6ecff',
    groundLight: '#6b4a2a',
    sun: '#fff0d4',
    beach: '#d8c38c',
    islandSide: '#6e4b2c',
    nightGlow: '#1d3b55',
    pick: '#fff2a0',
    sea: { deep: '#12485a', shallow: '#2f9fae', sky: '#bfe3ea', foam: '#f3fbfa', far: '#0d3442' },
  },
  /** Board pieces and signs (render/pieces.ts). */
  pieces: {
    outline: '#1a120b',
    robber: '#34323a',
    robberGlow: '#1a1620',
    /** the hooded bandit (owner 2026-12-05: "more than a simple black pawn") */
    bandit: {
      plinth: '#2a2830',
      cloak: '#3b3547',
      hood: '#332e3e',
      shadow: '#0b0a0f',
      eyes: '#ffcf4a',
      mask: '#7a1f24',
      sack: '#9a7650',
      rope: '#3a2a1c',
      belt: '#5a3a22',
      buckle: '#d4a73a',
      blade: '#c9ced4',
    },
    /** the number discs: paper gradient, ring, ink (red for 6 and 8) */
    token: { light: '#fffaf0', dark: '#e3d2a6', ring: '#a88a5e', ink: '#24180e', hot: '#b8281c' },
    tokenBase: '#d9c79c',
    /** harbour signs and their little docks */
    sign: { paper: '#f4ebd0', rim: '#7a5230', ink: '#2a1d12' },
    dock: { post: '#6b4426', board: '#7a5230', plank: '#9a6a3e', leg: '#5b3a20' },
  },
};

export const RESOURCE_NAME: Record<Resource, string> = {
  lumber: 'Lumber',
  brick: 'Brick',
  wool: 'Wool',
  grain: 'Grain',
  ore: 'Ore',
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

/**
 * Which colour each seat picked (owner: choose your own colour). The table sets this from the session's seats
 * before drawing; everything else keeps asking by seat number.
 */
let seatColors: number[] = [0, 1, 2, 3];
export function setSeatColors(colors: (number | undefined)[]) {
  seatColors = colors.map((c, i) => c ?? i);
}
function colorId(seat: number) {
  return (seatColors[seat] ?? seat) % THEME.players.length;
}

export function playerInk(seat: number): string {
  return THEME.playerInk[colorId(seat)]!;
}

export function playerColor(seat: number): string {
  return THEME.players[colorId(seat)]!;
}

export function colorById(id: number): string {
  return THEME.players[id % THEME.players.length]!;
}

/**
 * Colour-blind friendly player colours (Settings). Same names, but hues from the Okabe-Ito set and very different
 * lightness, so Red/Orange and Purple/Pink stay apart for the common kinds of colour blindness.
 */
const STANDARD_PLAYERS = [...THEME.players];
const STANDARD_INK = [...THEME.playerInk];
export const COLORBLIND_PLAYERS = [
  '#D55E00',
  '#0072B2',
  '#F0C33C',
  '#F2F2F2',
  '#4B2C7F',
  '#F5A3C7',
  '#1a1a1a',
  '#F0E442',
  '#009E73',
  '#56B4E9',
  '#7A4A20',
  '#B9E28C',
];
const COLORBLIND_INK = [
  '#fff',
  '#fff',
  '#3a2a1c',
  '#3a2a1c',
  '#fff',
  '#3a2a1c',
  '#fff',
  '#3a2a1c',
  '#fff',
  '#3a2a1c',
  '#fff',
  '#3a2a1c',
];
const CB_KEY = 'webtan.colorblind';

export function colorBlind(): boolean {
  try {
    return localStorage.getItem(CB_KEY) === '1';
  } catch {
    return false;
  }
}

/** Switches the palette for everything drawn from now on (open games redraw new pieces in the new colours). */
export function setColorBlind(on: boolean) {
  try {
    localStorage.setItem(CB_KEY, on ? '1' : '0');
  } catch {
    // applies for this visit only
  }
  THEME.players.splice(0, THEME.players.length, ...(on ? COLORBLIND_PLAYERS : STANDARD_PLAYERS));
  THEME.playerInk.splice(0, THEME.playerInk.length, ...(on ? COLORBLIND_INK : STANDARD_INK));
}

if (colorBlind()) setColorBlind(true);
