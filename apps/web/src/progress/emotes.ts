/**
 * Which emotes you have (D193, owner 2026-12-04: "include emotes to earn"). Most come free; the rest are earned by
 * playing, like calling cards, never bought. The chat shows locked ones greyed with how to earn them.
 * Online, the server doesn't check: an emote is harmless, and the guided game's unlocks are device-only anyway.
 */
import { EMOTES, type EmoteId } from '@webtan/protocol';
import { levelOf, type Progress } from './progress';

type Rule = { level: number } | { achievement: string };

const EARNED: Partial<Record<EmoteId, { rule: Rule; hint: string }>> = {
  zzz: { rule: { level: 3 }, hint: 'Reach level 3' },
  sneaky: { rule: { achievement: 'thickSkin' }, hint: 'Be robbed 10 times (Thick skin)' },
  dice: { rule: { level: 6 }, hint: 'Reach level 6' },
  trophy: { rule: { achievement: 'firstWin' }, hint: 'Win a game' },
  crown: { rule: { achievement: 'champion' }, hint: 'Win 10 games (Island champion)' },
  farmer: { rule: { achievement: 'win_plains' }, hint: 'Win on the Golden plains' },
  shepherd: { rule: { achievement: 'win_standard' }, hint: 'Win on the Temperate isle' },
  lumberjack: { rule: { achievement: 'win_jungle' }, hint: 'Win in the Deep jungle' },
  miner: { rule: { achievement: 'win_highlands' }, hint: 'Win on the Iron highlands' },
  brickmaker: { rule: { achievement: 'win_badlands' }, hint: 'Win on the Sunbaked badlands' },
  nomad: { rule: { achievement: 'islandHopper' }, hint: 'Win on all five kinds of island (Island hopper)' },
};

/** How to earn an emote, or null if everyone has it. */
export function emoteHint(id: EmoteId): string | null {
  return EARNED[id]?.hint ?? null;
}

/**
 * The picker's families (owner 2026-12-05: "one of each, then when clicked it shows all the emotes below it"):
 * the island's sheep, the islanders (one per kind of island), and the signs and props.
 */
export const EMOTE_FAMILIES: { id: string; label: string; emotes: EmoteId[] }[] = [
  { id: 'sheep', label: 'Sheep', emotes: ['ahoy', 'sheep', 'heart', 'wow', 'hmm', 'ohno', 'zzz', 'crown'] },
  {
    id: 'islanders',
    label: 'Islanders',
    emotes: ['farmer', 'shepherd', 'lumberjack', 'miner', 'brickmaker', 'nomad'],
  },
  { id: 'signs', label: 'Signs', emotes: ['gg', 'dice', 'trophy', 'sneaky'] },
];

/**
 * `grants`: rewards the server gave the signed-in account; 'maker' (the two who made the game, owner 2026-12-05:
 * "unlock all things emote related for both our accounts") has every emote.
 */
export function emotesOwned(p: Progress, grants: readonly string[] = []): Set<EmoteId> {
  const level = levelOf(p.xp).level;
  const out = new Set<EmoteId>();
  const gifted = grants.filter((g) => g.startsWith('gift:emote:')).map((g) => g.slice('gift:emote:'.length));
  for (const e of EMOTES) {
    const r = EARNED[e.id]?.rule;
    if (
      grants.includes('maker') ||
      gifted.includes(e.id) ||
      !r ||
      ('level' in r ? level >= r.level : r.achievement in p.achievements)
    )
      out.add(e.id);
  }
  return out;
}

/**
 * Rarity (owner 2026-12-05: "they still hold their rarity", like a card battler's collection): Common for the free
 * ones, then Rare, Epic and Legendary by how hard they are to earn. Shown as the card's colour; it never changes
 * what an emote does.
 */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export const RARITY_NAME: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};
const EMOTE_RARITY: Partial<Record<EmoteId, Rarity>> = {
  zzz: 'rare',
  dice: 'rare',
  sneaky: 'rare',
  trophy: 'epic',
  farmer: 'epic',
  shepherd: 'epic',
  lumberjack: 'epic',
  miner: 'epic',
  brickmaker: 'epic',
  crown: 'legendary',
  nomad: 'legendary',
};
export const emoteRarity = (id: EmoteId): Rarity => EMOTE_RARITY[id] ?? 'common';

/** The emote deck (owner 2026-12-05: "select xyz amount of emotes to then use in game"): what the in-game picker shows. */
export const DECK_SIZE = 8;

/** A saved deck made honest: owned, known and once each, topped up from what you have, in collection order. */
export function emoteDeck(saved: readonly string[] | undefined, owned: Set<EmoteId>): EmoteId[] {
  const deck: EmoteId[] = [];
  for (const id of saved ?? []) {
    if (deck.length < DECK_SIZE && owned.has(id as EmoteId) && !deck.includes(id as EmoteId))
      deck.push(id as EmoteId);
  }
  for (const f of EMOTE_FAMILIES)
    for (const id of f.emotes)
      if (deck.length < DECK_SIZE && owned.has(id) && !deck.includes(id)) deck.push(id);
  return deck;
}
