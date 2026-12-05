/**
 * Profile progress (owner wishlist 2026-12-01): XP, levels, a cosmetic-only currency ("shells"), lifetime stats,
 * achievements, and the last few games kept for the Theatre. Everything is worked out from a finished game's log,
 * for the one seat that is "you". Pure functions here; storage is in store.ts.
 *
 * Shells never buy anything that changes play (D70): they are for cosmetics only.
 */
import {
  BIOME_IDS,
  isBiomeId,
  replay,
  totalPoints,
  type BiomeId,
  type GameEvent,
  type GameLog,
  type GameState,
} from '@webtan/engine';

export interface Achievement {
  id: string;
  title: string;
  /** How to earn it, in plain words. */
  how: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'firstWin', title: 'First harvest', how: 'Win a game.' },
  { id: 'roadMaker', title: 'Road maker', how: 'Finish a game holding Longest Road.' },
  { id: 'warlord', title: 'Warlord', how: 'Finish a game holding Largest Army.' },
  { id: 'cityBuilder', title: 'City builder', how: 'Build 3 cities in one game.' },
  {
    id: 'loneWolf',
    title: 'Lone wolf',
    how: 'Win without trading with anyone (bank and harbours are fine).',
  },
  { id: 'comeback', title: 'Comeback', how: 'Win after trailing the leader by 4 or more points.' },
  { id: 'marketCorner', title: 'Cornered the market', how: 'Take 5 or more cards with one Monopoly.' },
  { id: 'thickSkin', title: 'Thick skin', how: 'Be robbed 10 times (over all your games).' },
  { id: 'veteran', title: 'Old salt', how: 'Play 10 games.' },
  { id: 'champion', title: 'Island champion', how: 'Win 10 games.' },
  { id: 'quickWin', title: 'Fair winds', how: 'Win in 40 turns or fewer.' },
  { id: 'fullHouse', title: 'Full house', how: 'Win a game against 3 other players.' },
  // one for each kind of island, and one for winning on them all (owner 2026-12-01: a completionist goal)
  { id: 'win_standard', title: 'Home waters', how: 'Win on the Temperate isle.' },
  { id: 'win_badlands', title: 'Sun-scorched', how: 'Win on the Sunbaked badlands.' },
  { id: 'win_jungle', title: 'Through the canopy', how: 'Win in the Deep jungle.' },
  { id: 'win_highlands', title: 'Iron will', how: 'Win on the Iron highlands.' },
  { id: 'win_plains', title: 'Golden harvest', how: 'Win on the Golden plains.' },
  { id: 'islandHopper', title: 'Island hopper', how: 'Win on all five kinds of island.' },
  // owner 2026-12-04: finishing the tutorial earns a calling card. Earned on the device (the game record doesn't
  // say it was the guided game), so it is one of DEVICE_ACHIEVEMENTS.
  { id: 'graduate', title: 'Learned the ropes', how: 'Finish the guided first game.' },
];

/**
 * Achievements a device may report about itself: harmless, cosmetic, and impossible for the server to see (the
 * guided first game is played offline). Everything else on a public card is counted by the server (D162).
 */
export const DEVICE_ACHIEVEMENTS = ['graduate'] as const;

/**
 * Which kind of island a game was played on, from its map's id (maps/generate.ts names them "<biome>-..." or
 * "large-<biome>-..."); any other map counts as the Temperate isle.
 */
export function biomeOf(log: GameLog): BiomeId {
  const parts = log.map.id.split('-');
  const id = parts[0] === 'large' ? parts[1] : parts[0];
  return id && isBiomeId(id) ? id : 'standard';
}

export interface Stats {
  played: number;
  wins: number;
  /** placements[0] = times 1st, [1] = 2nd, ... */
  placements: number[];
  pointsTotal: number;
  settlements: number;
  cities: number;
  roads: number;
  devCards: number;
  knights: number;
  stolen: number;
  robbed: number;
  trades: number;
  longestRoads: number;
  largestArmies: number;
}

export interface RecentGame {
  key: string;
  /** ISO date the game ended (from the device clock: the engine has none). */
  date: string;
  placement: number;
  players: number;
  points: number;
  winner: string;
  names: string[];
  log: GameLog;
}

export interface Progress {
  version: 1;
  xp: number;
  shells: number;
  stats: Stats;
  /** id → ISO date unlocked */
  achievements: Record<string, string>;
  /** Keys of games already counted, newest last (so a reload never counts a game twice). */
  counted: string[];
}

export const RECENT_LIMIT = 5;

export function emptyProgress(): Progress {
  return {
    version: 1,
    xp: 0,
    shells: 0,
    stats: {
      played: 0,
      wins: 0,
      placements: [0, 0, 0, 0],
      pointsTotal: 0,
      settlements: 0,
      cities: 0,
      roads: 0,
      devCards: 0,
      knights: 0,
      stolen: 0,
      robbed: 0,
      trades: 0,
      longestRoads: 0,
      largestArmies: 0,
    },
    achievements: {},
    counted: [],
  };
}

/** A game's identity: same seed and same length is the same game. */
export function gameKey(log: GameLog): string {
  return `${log.seed}#${log.actions.length}`;
}

/** Level from total XP: each level needs 100 more XP than the one before (100, 300, 600, 1000, ...). */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let floor = 0;
  while (xp >= floor + level * 100) {
    floor += level * 100;
    level++;
  }
  return { level, into: xp - floor, need: level * 100 };
}

/** XP and shells by placement (owner: 1st the most, 2nd some, 3rd only a little XP). */
export const PLACE_XP = [100, 50, 20, 10, 10, 10];
export const PLACE_SHELLS = [30, 10, 0, 0, 0, 0];
export const ACHIEVEMENT_XP = 50;

/**
 * How much a game counts toward XP and shells, by who you played (owner 2026-12-01: "levelling is a little too
 * easy ... a bot in the game should reduce the XP"). Each opponent is worth a share; the game is worth the
 * average. People online count fully; a second person on your own device a bit less (it is easy to play both
 * seats); bots by how hard they are. Achievements are not scaled: each is earned once.
 */
export type Opponent = 'online' | 'sameDevice' | 'easy' | 'normal' | 'hard' | 'expert';
/** Bots by strength (D195: the old Easy/Normal/Hard are now Normal/Hard/Expert and keep their weights). */
export const OPPONENT_WEIGHT: Record<Opponent, number> = {
  online: 1,
  sameDevice: 0.6,
  easy: 0.2,
  normal: 0.3,
  hard: 0.5,
  expert: 0.7,
};
export function gameWeight(opponents: Opponent[]): number {
  if (!opponents.length) return 1;
  return opponents.reduce((s, o) => s + OPPONENT_WEIGHT[o], 0) / opponents.length;
}
export const ACHIEVEMENT_SHELLS = 10;

export interface GameResult {
  key: string;
  placement: number;
  players: number;
  points: number;
  won: boolean;
  winner: number;
  xp: number;
  shells: number;
  /** How much this game counted (gameWeight): 1 against people online. */
  weight: number;
  unlocked: Achievement[];
  stats: Stats;
  turns: number;
}

/** Finishing order: the winner first, then by total points (ties keep seat order). */
export function placements(s: GameState): number[] {
  const order = [...s.turnOrder].sort((a, b) => {
    if (a === s.winner) return -1;
    if (b === s.winner) return 1;
    return totalPoints(s, b) - totalPoints(s, a);
  });
  return order;
}

/** What this finished game is worth to seat `me`. `before` is the progress so far (for lifetime achievements). */
export function assessGame(
  log: GameLog,
  me: number,
  before: Progress,
  opponents: Opponent[] = [],
): GameResult | null {
  const { state, events } = replay(log);
  if (state.winner === null) return null;
  const order = placements(state);
  const placement = order.indexOf(me) + 1;
  if (placement === 0) return null;
  const won = state.winner === me;
  const points = totalPoints(state, me);
  const g = tally(events, me, state.players.length);
  const stats: Stats = addStats(before.stats, {
    ...g.stats,
    played: 1,
    wins: won ? 1 : 0,
    placements: Array.from({ length: Math.max(4, before.stats.placements.length) }, (_, i) =>
      i === placement - 1 ? 1 : 0,
    ),
    pointsTotal: points,
    longestRoads: state.awards.longestRoad === me ? 1 : 0,
    largestArmies: state.awards.largestArmy === me ? 1 : 0,
  });

  const earned = new Set<string>();
  if (won) earned.add('firstWin');
  if (state.awards.longestRoad === me) earned.add('roadMaker');
  if (state.awards.largestArmy === me) earned.add('warlord');
  if (g.stats.cities >= 3) earned.add('cityBuilder');
  if (won && g.stats.trades === 0) earned.add('loneWolf');
  if (won && g.worstDeficit >= 4) earned.add('comeback');
  if (g.bestMonopoly >= 5) earned.add('marketCorner');
  if (stats.robbed >= 10) earned.add('thickSkin');
  if (stats.played >= 10) earned.add('veteran');
  if (stats.wins >= 10) earned.add('champion');
  if (won && g.turns <= 40) earned.add('quickWin');
  if (won && state.players.length >= 4) earned.add('fullHouse');
  if (won) earned.add(`win_${biomeOf(log)}`);
  if (BIOME_IDS.every((b) => earned.has(`win_${b}`) || before.achievements[`win_${b}`]))
    earned.add('islandHopper');
  const unlocked = ACHIEVEMENTS.filter((a) => earned.has(a.id) && !before.achievements[a.id]);

  const weight = gameWeight(opponents);
  const xp =
    Math.round(((PLACE_XP[placement - 1] ?? 10) + points * 5) * weight) + unlocked.length * ACHIEVEMENT_XP;
  const shells =
    Math.round((PLACE_SHELLS[placement - 1] ?? 0) * weight) + unlocked.length * ACHIEVEMENT_SHELLS;
  return {
    key: gameKey(log),
    placement,
    players: state.players.length,
    points,
    won,
    winner: state.winner,
    xp,
    shells,
    weight,
    unlocked,
    stats,
    turns: g.turns,
  };
}

/** Applies a result to progress (returns a new object). Counting the same game twice does nothing. */
export function applyResult(p: Progress, r: GameResult, date: string): Progress {
  if (p.counted.includes(r.key)) return p;
  const achievements = { ...p.achievements };
  for (const a of r.unlocked) achievements[a.id] = date;
  return {
    ...p,
    xp: p.xp + r.xp,
    shells: p.shells + r.shells,
    stats: r.stats,
    achievements,
    counted: [...p.counted, r.key].slice(-50),
  };
}

type Counted = Omit<
  Stats,
  'played' | 'wins' | 'placements' | 'pointsTotal' | 'longestRoads' | 'largestArmies'
>;

function tally(events: GameEvent[], me: number, n: number) {
  const stats: Counted = {
    settlements: 0,
    cities: 0,
    roads: 0,
    devCards: 0,
    knights: 0,
    stolen: 0,
    robbed: 0,
    trades: 0,
  };
  // public points over time, to spot a comeback
  const pts = Array.from({ length: n }, () => 0);
  let worstDeficit = 0;
  let bestMonopoly = 0;
  let turns = 0;
  for (const e of events) {
    switch (e.type) {
      case 'TurnStarted':
        turns = Math.max(turns, e.turn);
        worstDeficit = Math.max(worstDeficit, Math.max(...pts) - pts[me]!);
        break;
      case 'SettlementBuilt':
        pts[e.player]!++;
        if (e.player === me) stats.settlements++;
        break;
      case 'CityBuilt':
        pts[e.player]!++;
        if (e.player === me) stats.cities++;
        break;
      case 'RoadBuilt':
        if (e.player === me) stats.roads++;
        break;
      case 'AwardChanged':
        if (e.from !== null) pts[e.from]! -= 2;
        if (e.to !== null) pts[e.to]! += 2;
        break;
      case 'DevCardBought':
        if (e.player === me) stats.devCards++;
        break;
      case 'DevCardPlayed':
        if (e.player === me && e.card === 'knight') stats.knights++;
        break;
      case 'CardStolen':
        if (e.thief === me) stats.stolen++;
        if (e.victim === me) stats.robbed++;
        break;
      case 'TradeCompleted':
        if (e.from === me || e.with === me) stats.trades++;
        break;
      case 'MonopolyTaken':
        if (e.player === me) bestMonopoly = Math.max(bestMonopoly, e.total);
        break;
      default:
        break;
    }
  }
  return { stats, worstDeficit, bestMonopoly, turns };
}

function addStats(a: Stats, b: Stats): Stats {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Stats)[]) {
    if (k === 'placements') {
      const len = Math.max(a.placements.length, b.placements.length);
      out.placements = Array.from({ length: len }, (_, i) => (a.placements[i] ?? 0) + (b.placements[i] ?? 0));
    } else {
      out[k] = a[k] + b[k];
    }
  }
  return out;
}

/**
 * Two accounts' server-counted progress as one (owner tool, D265: a player who signed in with Discord and got a new
 * account keeps what the old one earned). Games are counted once per account, so stats and points add up;
 * achievements keep the earlier date. A game both somehow counted is counted once, by keeping the larger side.
 */
export function mergeProgress(a: Progress, b: Progress): Progress {
  if (a.counted.some((k) => b.counted.includes(k))) return a.xp >= b.xp ? a : b;
  const stats = { ...a.stats };
  for (const k of Object.keys(stats) as (keyof Stats)[]) {
    if (k === 'placements')
      stats.placements = a.stats.placements.map((n, i) => n + (b.stats.placements[i] ?? 0));
    else stats[k] = a.stats[k] + b.stats[k];
  }
  const achievements = { ...b.achievements };
  for (const [id, date] of Object.entries(a.achievements))
    if (!achievements[id] || date < achievements[id]) achievements[id] = date;
  return {
    version: 1,
    xp: a.xp + b.xp,
    shells: a.shells + b.shells,
    stats,
    achievements,
    counted: [...b.counted, ...a.counted].slice(-50),
  };
}
