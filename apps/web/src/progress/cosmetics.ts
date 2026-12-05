/**
 * Profile cosmetics and the Voyage rewards track (owner 2026-12-01: the profile as a showcase, with a battle-pass
 * style track to redeem things). Everything here is earned by playing; nothing is sold and nothing changes the
 * game (STRATEGY §2). Pure data and rules; the art lives in ui/profile.
 */
import { ACHIEVEMENTS, levelOf, type Progress } from './progress';
import { emoteDeck, emotesOwned, type Rarity } from './emotes';
import type { EmoteId } from '@webtan/protocol';

export type CardId =
  | 'harbour'
  | 'fields'
  | 'forest'
  | 'quarry'
  | 'peaks'
  | 'meadow'
  | 'lighthouse'
  | 'storm'
  | 'robber'
  | 'legend'
  | 'founder'
  | 'bugHunter'
  | 'chart'
  | 'cup';
export type EmblemId =
  | 'settlement'
  | 'road'
  | 'grain'
  | 'lumber'
  | 'brick'
  | 'wool'
  | 'ore'
  | 'city'
  | 'knight'
  | 'trade'
  | 'longestRoad'
  | 'largestArmy'
  | 'star'
  | 'bank';

export const CARDS: Record<CardId, string> = {
  harbour: 'Calm harbour',
  fields: 'Golden fields',
  forest: 'Forest dawn',
  quarry: 'Red quarry',
  peaks: 'Misty peaks',
  meadow: 'Sheep meadow',
  lighthouse: 'Lighthouse night',
  storm: 'Storm at sea',
  robber: "Robber's lantern",
  legend: 'Island legend',
  founder: 'First voyage',
  bugHunter: "Bug hunter's lamp",
  chart: 'First chart',
  cup: 'Golden cup',
};

export const EMBLEMS: Record<EmblemId, string> = {
  settlement: 'Settlement',
  road: 'Road',
  grain: 'Grain',
  lumber: 'Lumber',
  brick: 'Brick',
  wool: 'Wool',
  ore: 'Ore',
  city: 'City',
  knight: 'Knight',
  trade: 'Handshake',
  longestRoad: 'Longest Road',
  largestArmy: 'Largest Army',
  star: 'Star',
  bank: 'Harbour bank',
};

export type Reward =
  { kind: 'card'; id: CardId } | { kind: 'emblem'; id: EmblemId } | { kind: 'title'; id: string };

/**
 * Rewards only the server can give (docs/BETA.md section 5, D185), sent with your account and with player cards.
 * Never sold, and not given again after the beta: that's what makes them worth having.
 */
export const GRANT_REWARDS: Record<string, { rewards: Reward[]; hint: string }> = {
  founder: {
    rewards: [
      { kind: 'card', id: 'founder' },
      { kind: 'title', id: 'Founding Tester' },
    ],
    hint: 'Played in the closed beta',
  },
  bugHunter: {
    rewards: [
      { kind: 'card', id: 'bugHunter' },
      { kind: 'title', id: 'Bug Hunter' },
    ],
    hint: 'Report a bug (signed in) that gets fixed',
  },
  cupFinalist: {
    rewards: [{ kind: 'title', id: 'Cup finalist' }],
    hint: 'Win 3 games in one weekly cup run',
  },
  cupChampion: {
    rewards: [
      { kind: 'card', id: 'cup' },
      { kind: 'title', id: 'Cup champion' },
    ],
    hint: 'A perfect weekly cup run: 5 wins',
  },
};

/** The Voyage: one reward for each level from 2 to 20, claimed by hand so reaching a level feels like something. */
export const VOYAGE: { level: number; reward: Reward }[] = [
  { level: 2, reward: { kind: 'emblem', id: 'road' } },
  { level: 3, reward: { kind: 'card', id: 'fields' } },
  { level: 4, reward: { kind: 'title', id: 'Settler' } },
  { level: 5, reward: { kind: 'emblem', id: 'grain' } },
  { level: 6, reward: { kind: 'card', id: 'forest' } },
  { level: 7, reward: { kind: 'emblem', id: 'lumber' } },
  { level: 8, reward: { kind: 'title', id: 'Builder' } },
  { level: 9, reward: { kind: 'card', id: 'quarry' } },
  { level: 10, reward: { kind: 'emblem', id: 'city' } },
  { level: 11, reward: { kind: 'emblem', id: 'brick' } },
  { level: 12, reward: { kind: 'card', id: 'meadow' } },
  { level: 13, reward: { kind: 'emblem', id: 'wool' } },
  { level: 14, reward: { kind: 'title', id: 'Merchant' } },
  { level: 15, reward: { kind: 'card', id: 'peaks' } },
  { level: 16, reward: { kind: 'emblem', id: 'ore' } },
  { level: 17, reward: { kind: 'card', id: 'lighthouse' } },
  { level: 18, reward: { kind: 'title', id: 'Governor' } },
  { level: 19, reward: { kind: 'emblem', id: 'bank' } },
  { level: 20, reward: { kind: 'card', id: 'legend' } },
];

/** Achievements unlock things of their own, straight away (no claiming). */
export const ACHIEVEMENT_REWARDS: Record<string, Reward> = {
  firstWin: { kind: 'emblem', id: 'star' },
  roadMaker: { kind: 'emblem', id: 'longestRoad' },
  warlord: { kind: 'emblem', id: 'largestArmy' },
  cityBuilder: { kind: 'title', id: 'City planner' },
  loneWolf: { kind: 'title', id: 'Lone wolf' },
  comeback: { kind: 'card', id: 'storm' },
  marketCorner: { kind: 'title', id: 'Market cornerer' },
  thickSkin: { kind: 'card', id: 'robber' },
  veteran: { kind: 'title', id: 'Old salt' },
  champion: { kind: 'title', id: 'Island champion' },
  quickWin: { kind: 'emblem', id: 'knight' },
  fullHouse: { kind: 'emblem', id: 'trade' },
  win_standard: { kind: 'title', id: 'Home islander' },
  win_badlands: { kind: 'title', id: 'Sun-scorched' },
  win_jungle: { kind: 'title', id: 'Canopy walker' },
  win_highlands: { kind: 'title', id: 'Iron-willed' },
  win_plains: { kind: 'title', id: 'Harvest keeper' },
  islandHopper: { kind: 'title', id: 'Island hopper' },
  graduate: { kind: 'card', id: 'chart' },
};

/** What everyone starts with. */
const STARTER: Reward[] = [
  { kind: 'card', id: 'harbour' },
  { kind: 'emblem', id: 'settlement' },
  { kind: 'title', id: 'Newcomer' },
];

export const STAT_KEYS = [
  'games',
  'wins',
  'winRate',
  'avgPoints',
  'cities',
  'longestRoads',
  'largestArmies',
  'stolen',
  'achievements',
  'level',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export const STAT_NAMES: Record<StatKey, string> = {
  games: 'Games',
  wins: 'Wins',
  winRate: 'Win rate',
  avgPoints: 'Avg points',
  cities: 'Cities built',
  longestRoads: 'Longest Roads',
  largestArmies: 'Largest Armies',
  stolen: 'Cards stolen',
  achievements: 'Achievements',
  level: 'Level',
};

export function statValue(p: Progress, key: StatKey): string {
  const s = p.stats;
  switch (key) {
    case 'games':
      return String(s.played);
    case 'wins':
      return String(s.wins);
    case 'winRate':
      return `${s.played ? Math.round((100 * s.wins) / s.played) : 0}%`;
    case 'avgPoints':
      return s.played ? (s.pointsTotal / s.played).toFixed(1) : '0.0';
    case 'cities':
      return String(s.cities);
    case 'longestRoads':
      return String(s.longestRoads);
    case 'largestArmies':
      return String(s.largestArmies);
    case 'stolen':
      return String(s.stolen);
    case 'achievements':
      return `${Object.keys(p.achievements).length}/${ACHIEVEMENTS.length}`;
    case 'level':
      return String(levelOf(p.xp).level);
  }
}

/** What the player shows off; every field must be something they have unlocked. */
export interface Showcase {
  card: CardId;
  emblem: EmblemId;
  title: string;
  /** Up to 3 achievement ids. */
  featured: string[];
  /** Exactly 4 stats. */
  stats: StatKey[];
  /** The emote deck (progress/emotes.ts, DECK_SIZE), in slot order. */
  emotes: EmoteId[];
  /** The profile background. */
  theme: ThemeId;
}

export const DEFAULT_SHOWCASE: Showcase = {
  card: 'harbour',
  emblem: 'settlement',
  title: 'Newcomer',
  featured: [],
  stats: ['games', 'wins', 'winRate', 'level'],
  emotes: [],
  theme: 'harbour',
};

export interface Unlocks {
  cards: Set<CardId>;
  emblems: Set<EmblemId>;
  titles: Set<string>;
  emotes: Set<EmoteId>;
  themes: Set<ThemeId>;
}

/**
 * Profile themes (audit 02 proposal 7, owner 2026-12-05: "same with profile themes an all", rarity included): the
 * background of your profile and of your player card when others open it. Earned like emotes, never bought.
 */
export const THEME_IDS = ['harbour', 'midnight', 'forest', 'ember', 'royal', 'aurora', 'gilded'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
type ThemeRule = { level: number } | { achievement: string } | { grant: string[] } | null;
export const THEMES: Record<ThemeId, { name: string; rarity: Rarity; rule: ThemeRule; hint: string }> = {
  harbour: { name: 'Harbour', rarity: 'common', rule: null, hint: 'Everyone starts with this' },
  midnight: { name: 'Midnight sea', rarity: 'rare', rule: { level: 5 }, hint: 'Reach level 5' },
  forest: { name: 'Deep forest', rarity: 'rare', rule: { level: 10 }, hint: 'Reach level 10' },
  ember: { name: 'Ember', rarity: 'epic', rule: { achievement: 'warlord' }, hint: 'Achievement: Warlord' },
  royal: {
    name: 'Royal court',
    rarity: 'epic',
    rule: { achievement: 'cityBuilder' },
    hint: 'Achievement: City builder',
  },
  aurora: {
    name: 'Aurora',
    rarity: 'legendary',
    rule: { achievement: 'champion' },
    hint: 'Achievement: Island champion',
  },
  gilded: {
    name: 'Gilded',
    rarity: 'legendary',
    rule: { grant: ['founder', 'maker'] },
    hint: 'Played in the closed beta',
  },
};

const key = (r: Reward) => `${r.kind}:${r.id}`;

/** Items the owner gave this account by hand (server grants `gift:<kind>:<id>`, D265). */
export function giftsOf(
  grants: readonly string[],
  kind: 'card' | 'emblem' | 'title' | 'emote' | 'theme',
): string[] {
  const head = `gift:${kind}:`;
  return grants.filter((g) => g.startsWith(head)).map((g) => g.slice(head.length));
}

/** Everything unlocked: the starter set, claimed Voyage levels, and achievement rewards. */
export function unlocks(p: Progress, claimed: number[], grants: readonly string[] = []): Unlocks {
  const level = levelOf(p.xp).level;
  const got: Reward[] = [...STARTER];
  for (const g of grants) got.push(...(GRANT_REWARDS[g]?.rewards ?? []));
  for (const v of VOYAGE) if (claimed.includes(v.level) && v.level <= level) got.push(v.reward);
  for (const id of Object.keys(p.achievements)) {
    const r = ACHIEVEMENT_REWARDS[id];
    if (r) got.push(r);
  }
  const u: Unlocks = {
    cards: new Set(),
    emblems: new Set(),
    titles: new Set(),
    emotes: emotesOwned(p, grants),
    themes: new Set(
      THEME_IDS.filter((id) => {
        const r = THEMES[id].rule;
        if (!r || grants.includes('maker') || giftsOf(grants, 'theme').includes(id)) return true;
        if ('level' in r) return level >= r.level;
        if ('achievement' in r) return r.achievement in p.achievements;
        return r.grant.some((g) => grants.includes(g));
      }),
    ),
  };
  for (const id of giftsOf(grants, 'card')) if (id in CARDS) u.cards.add(id as CardId);
  for (const id of giftsOf(grants, 'emblem')) if (id in EMBLEMS) u.emblems.add(id as EmblemId);
  for (const id of giftsOf(grants, 'title')) if (ALL_TITLES.includes(id)) u.titles.add(id);
  for (const r of got) {
    if (r.kind === 'card') u.cards.add(r.id);
    else if (r.kind === 'emblem') u.emblems.add(r.id);
    else u.titles.add(r.id);
  }
  return u;
}

/** Voyage levels reached but not yet claimed. */
export function claimable(p: Progress, claimed: number[]): number[] {
  const level = levelOf(p.xp).level;
  return VOYAGE.filter((v) => v.level <= level && !claimed.includes(v.level)).map((v) => v.level);
}

/** Keep a stored showcase honest: anything no longer unlocked (or unknown) falls back to the default. */
export function cleanShowcase(s: Partial<Showcase> | null | undefined, p: Progress, u: Unlocks): Showcase {
  const d = DEFAULT_SHOWCASE;
  const featured = (s?.featured ?? []).filter((id) => id in p.achievements).slice(0, 3);
  const stats = (s?.stats ?? []).filter((k): k is StatKey => (STAT_KEYS as readonly string[]).includes(k));
  return {
    card: s?.card && u.cards.has(s.card) ? s.card : d.card,
    emblem: s?.emblem && u.emblems.has(s.emblem) ? s.emblem : d.emblem,
    title: s?.title && u.titles.has(s.title) ? s.title : d.title,
    featured: [...new Set(featured)],
    stats: stats.length === 4 ? stats : d.stats,
    emotes: emoteDeck(s?.emotes, u.emotes),
    theme: s?.theme && u.themes.has(s.theme) ? s.theme : d.theme,
  };
}

export function rewardName(r: Reward): string {
  if (r.kind === 'card') return `${CARDS[r.id]} calling card`;
  if (r.kind === 'emblem') return `${EMBLEMS[r.id]} emblem`;
  return `Title: ${r.id}`;
}

export { key as rewardKey };

/** How to earn a reward, for locked items: "Reach level 9" or "Achievement: Comeback". */
export function unlockHint(r: Reward): string {
  if (r.kind === 'title' && r.id === 'Newcomer') return 'Everyone starts with this';
  const v = VOYAGE.find((x) => x.reward.kind === r.kind && x.reward.id === r.id);
  if (v) return `Reach level ${v.level}`;
  const a = Object.entries(ACHIEVEMENT_REWARDS).find(([, x]) => x.kind === r.kind && x.id === r.id);
  if (a) return `Achievement: ${ACHIEVEMENTS.find((x) => x.id === a[0])?.title ?? a[0]}`;
  const g = Object.values(GRANT_REWARDS).find((x) =>
    x.rewards.some((y) => y.kind === r.kind && y.id === r.id),
  );
  if (g) return g.hint;
  return 'Everyone starts with this';
}

/** Every title that exists, in the order they are earned. */
export const ALL_TITLES: string[] = [
  'Newcomer',
  ...VOYAGE.filter((v) => v.reward.kind === 'title').map((v) => v.reward.id),
  ...Object.values(ACHIEVEMENT_REWARDS)
    .filter((r) => r.kind === 'title')
    .map((r) => r.id),
  ...Object.values(GRANT_REWARDS).flatMap((g) =>
    g.rewards.filter((r) => r.kind === 'title').map((r) => r.id),
  ),
];

/**
 * Rarity of a profile reward (owner 2026-12-05: "same with profile themes an all"), on the same scale as emotes:
 * what everyone starts with and the early Voyage are Common; later Voyage levels Rare then Epic; achievements Epic;
 * the hardest achievements, level 20 and rewards only the server gives are Legendary.
 */
const LEGENDARY_ACHIEVEMENTS = ['champion', 'islandHopper'];
export function rewardRarity(r: Reward): Rarity {
  const k = key(r);
  if (STARTER.some((x) => key(x) === k)) return 'common';
  if (Object.values(GRANT_REWARDS).some((g) => g.rewards.some((x) => key(x) === k))) return 'legendary';
  const v = VOYAGE.find((x) => key(x.reward) === k);
  if (v) return v.level >= 20 ? 'legendary' : v.level >= 15 ? 'epic' : v.level >= 8 ? 'rare' : 'common';
  const a = Object.entries(ACHIEVEMENT_REWARDS).find(([, x]) => key(x) === k);
  if (a) return LEGENDARY_ACHIEVEMENTS.includes(a[0]) ? 'legendary' : 'epic';
  return 'common';
}
