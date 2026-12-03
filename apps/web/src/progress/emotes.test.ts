import { describe, expect, it } from 'vitest';
import { EMOTES } from '@webtan/protocol';
import { DECK_SIZE, EMOTE_FAMILIES, emoteDeck, emoteHint, emoteRarity, emotesOwned } from './emotes';
import { emptyProgress } from './progress';

describe('earned emotes (D193)', () => {
  it('a new player has the free ones only', () => {
    const own = emotesOwned(emptyProgress());
    expect(own.has('ahoy')).toBe(true);
    expect(own.has('sheep')).toBe(true);
    expect(own.has('crown')).toBe(false);
    expect(emoteHint('crown')).toMatch(/Win 10/);
    expect(emoteHint('ahoy')).toBeNull();
  });
  it('levels and achievements unlock the rest', () => {
    const p = {
      ...emptyProgress(),
      xp: 10_000,
      achievements: { firstWin: 'x', champion: 'x', thickSkin: 'x' },
    };
    const own = emotesOwned(p);
    for (const id of ['zzz', 'dice', 'trophy', 'crown', 'sneaky'] as const) expect(own.has(id)).toBe(true);
  });
  it('each islander is earned by winning on its kind of island', () => {
    expect(emotesOwned(emptyProgress()).has('farmer')).toBe(false);
    const p = { ...emptyProgress(), achievements: { win_plains: 'x', win_highlands: 'x' } };
    const own = emotesOwned(p);
    expect(own.has('farmer')).toBe(true);
    expect(own.has('miner')).toBe(true);
    expect(own.has('lumberjack')).toBe(false);
    expect(emoteHint('brickmaker')).toMatch(/badlands/);
  });
  it('the makers have every emote; every emote is in exactly one family', () => {
    expect(emotesOwned(emptyProgress(), ['maker']).size).toBe(EMOTES.length);
    const listed = EMOTE_FAMILIES.flatMap((f) => f.emotes);
    expect([...listed].sort()).toEqual(EMOTES.map((e) => e.id).sort());
    expect(emoteHint('nomad')).toMatch(/all five/);
  });
  it('the deck keeps what you chose that you still own, once each, and tops up to eight', () => {
    const own = emotesOwned(emptyProgress());
    const deck = emoteDeck(['gg', 'crown', 'gg', 'nonsense', 'wow'], own);
    expect(deck.slice(0, 2)).toEqual(['gg', 'wow']);
    expect(deck).not.toContain('crown');
    expect(new Set(deck).size).toBe(deck.length);
    expect(deck.length).toBe(Math.min(DECK_SIZE, own.size));
    const all = emotesOwned(emptyProgress(), ['maker']);
    expect(emoteDeck(undefined, all)).toHaveLength(DECK_SIZE);
  });
  it('rarity follows how hard an emote is to earn', () => {
    expect(emoteRarity('ahoy')).toBe('common');
    expect(emoteRarity('dice')).toBe('rare');
    expect(emoteRarity('miner')).toBe('epic');
    expect(emoteRarity('nomad')).toBe('legendary');
  });
});
