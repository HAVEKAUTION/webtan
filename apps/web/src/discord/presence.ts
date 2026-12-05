/**
 * What your Discord profile shows while you play Webtan (owner idea 2026-12-05: Rich Presence in depth; D262).
 * Discord's guidance for Activities: short snippets, say whether you're solo or in a group, the game mode, party
 * size, and art for every state including the menus. Activities can set type, details, state, timestamps, assets
 * and party; buttons and join secrets don't apply (Discord adds Ask to Join itself). Needs the
 * `rpc.activities.write` permission, asked for at sign-in (discord.ts).
 */
import { PUBLIC_ICON } from './site';

export type Mode = 'solo' | 'pass' | 'casual' | 'ranked' | 'cup';

export type Where =
  | { at: 'menu' | 'maps' | 'builder' | 'profile' | 'replay' | 'setup' }
  | { at: 'lobby'; mode: Mode; people: number; seats: number }
  | {
      at: 'game';
      mode: Mode;
      turn: number;
      points: number | null;
      /** people at the table (bots not counted) and seats */
      people: number;
      seats: number;
      /** when this game started, ms */
      since: number;
      /** once the game is over: did you win */
      result?: 'won' | 'over';
    };

export interface Activity {
  type: 0;
  details: string;
  state?: string;
  timestamps?: { start: number };
  assets: { large_image: string; large_text: string };
  party?: { size: [number, number] };
}

const MODE: Record<Mode, string> = {
  solo: 'Solo',
  pass: 'Pass and play',
  casual: 'Casual table',
  ranked: 'Ranked',
  cup: 'Weekly cup',
};

export function activityFor(w: Where): Activity {
  const assets = { large_image: PUBLIC_ICON, large_text: 'Webtan' };
  switch (w.at) {
    case 'menu':
      return { type: 0, details: 'In the menus', assets };
    case 'setup':
      return { type: 0, details: 'Setting up a game', assets };
    case 'maps':
      return { type: 0, details: 'Browsing maps', state: 'Map workshop', assets };
    case 'builder':
      return { type: 0, details: 'Building an island', state: 'Map workshop', assets };
    case 'profile':
      return { type: 0, details: 'Looking at their profile', assets };
    case 'replay':
      return { type: 0, details: 'Watching a game back', assets };
    case 'lobby':
      return {
        type: 0,
        details: `${MODE[w.mode]}: waiting to start`,
        state: w.people < w.seats ? 'Looking for players' : 'Table full',
        assets,
        party: { size: [Math.max(1, w.people), Math.max(1, w.seats)] },
      };
    case 'game': {
      const alone = w.mode === 'solo';
      const bots = w.seats - w.people;
      const details = alone ? `Solo vs ${bots} bot${bots === 1 ? '' : 's'}` : MODE[w.mode];
      const state = w.result
        ? w.result === 'won'
          ? 'Won the game'
          : 'Game over'
        : `Turn ${w.turn}${w.points === null ? '' : ` · ${w.points} point${w.points === 1 ? '' : 's'}`}`;
      return {
        type: 0,
        details,
        state,
        ...(w.result ? {} : { timestamps: { start: w.since } }),
        assets,
        ...(alone ? {} : { party: { size: [Math.max(1, w.people), Math.max(1, w.seats)] } }),
      };
    }
  }
}

/** When each game was first seen here (per session object and game number), so the timer doesn't restart. */
const started = new WeakMap<object, Map<number, number>>();
export function gameSince(session: object, game: number, now = Date.now()): number {
  let m = started.get(session);
  if (!m) started.set(session, (m = new Map()));
  if (!m.has(game)) m.set(game, now);
  return m.get(game)!;
}
