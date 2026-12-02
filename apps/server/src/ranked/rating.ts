/**
 * Ranked ratings (D148). Plain numbers, no I/O, so they are tested on their own.
 *
 * Multiplayer Elo: a game of n players is read as every pair playing each other once. Placing above someone is a
 * win against them, the same place is a draw. Each player's change is K/(n-1) times the sum of (score - expected)
 * over everyone else, so a 4-player game moves about as much as one head-to-head game. New players move faster
 * (provisional K) until they have played PROVISIONAL_GAMES ranked games.
 */
export const START_RATING = 1200;
export const K = 32;
export const K_PROVISIONAL = 48;
export const PROVISIONAL_GAMES = 10;

export interface Rated {
  rating: number;
  games: number;
  /** 1 = first. Equal places draw. */
  place: number;
}

export function expected(a: number, b: number): number {
  return 1 / (1 + 10 ** ((b - a) / 400));
}

/** New ratings, in the same order, rounded to whole points. */
export function rate(players: Rated[]): number[] {
  const n = players.length;
  if (n < 2) return players.map((p) => p.rating);
  return players.map((p, i) => {
    let sum = 0;
    players.forEach((q, j) => {
      if (i === j) return;
      const score = p.place < q.place ? 1 : p.place === q.place ? 0.5 : 0;
      sum += score - expected(p.rating, q.rating);
    });
    const k = p.games < PROVISIONAL_GAMES ? K_PROVISIONAL : K;
    return Math.round(p.rating + (k / (n - 1)) * sum);
  });
}

/**
 * Places from the end of a game: the winner first, then everyone else by their points (hidden ones counted),
 * equal points sharing a place. Anyone who abandoned shares last place, below everyone who stayed.
 */
export function placements(
  points: number[],
  winner: number | null,
  abandoned: ReadonlySet<number>,
): number[] {
  const key = (p: number) => (abandoned.has(p) ? -1 : p === winner ? Infinity : points[p]!);
  return points.map((_, p) => 1 + points.filter((__, q) => key(q) > key(p)).length);
}

/**
 * Time out from ranked after abandoning (AFK penalty, D148): 15 minutes for the first in a day, doubling for each
 * more, at most a day.
 */
export function cooldownMs(abandonsToday: number): number {
  if (abandonsToday <= 0) return 0;
  return Math.min(24 * 60, 15 * 2 ** (abandonsToday - 1)) * 60_000;
}
