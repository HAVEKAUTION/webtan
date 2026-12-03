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
};

/** How to earn an emote, or null if everyone has it. */
export function emoteHint(id: EmoteId): string | null {
  return EARNED[id]?.hint ?? null;
}

export function emotesOwned(p: Progress): Set<EmoteId> {
  const level = levelOf(p.xp).level;
  const out = new Set<EmoteId>();
  for (const e of EMOTES) {
    const r = EARNED[e.id]?.rule;
    if (!r || ('level' in r ? level >= r.level : r.achievement in p.achievements)) out.add(e.id);
  }
  return out;
}
