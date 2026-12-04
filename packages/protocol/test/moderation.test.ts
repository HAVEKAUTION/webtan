import { describe, expect, it } from 'vitest';
import { checkText, cleanDisplayName } from '../src/moderation';

describe('text checks for names and comments (docs/RELEASE_PLAN.md)', () => {
  it('catches rude words through common tricks', () => {
    for (const t of [
      'fuck',
      'FUCK you',
      'f.u.c.k',
      'f u c k',
      'fuuuuck',
      'sh1t',
      '$hit',
      'b!tch',
      'Fück',
      'a$$',
      'big tits',
    ])
      expect(checkText(t), t).toBe('rude');
  });

  it('leaves innocent words alone (no Scunthorpe problem)', () => {
    for (const t of [
      'Scunthorpe',
      'class act',
      'Cassandra',
      'document',
      'Titus',
      'Sussex',
      'shiitake',
      'cockatoo fan',
      'Dickens',
      'grapes',
      'therapist',
      'Pakistan',
      'raccoon',
    ])
      expect(checkText(t), t).toBeNull();
    for (const t of [
      'Sam the Bold',
      'Jimbob',
      'Island Queen',
      'Grain Baron 99',
      'Sweet Pea',
      'Assassin Creed fan',
    ])
      expect(checkText(t), t).toBeNull();
  });

  it('names cannot pass as staff or the game', () => {
    expect(checkText('Admin', 'name')).toBe('reserved');
    expect(checkText('Webtan Official', 'name')).toBe('reserved');
    expect(checkText('Admin', 'comment')).toBeNull();
  });

  it('display names are trimmed, sized and checked', () => {
    expect(cleanDisplayName('  Sam   the  Bold ')).toEqual({ name: 'Sam the Bold' });
    expect(cleanDisplayName('S')).toHaveProperty('error');
    expect(cleanDisplayName('x'.repeat(21))).toHaveProperty('error');
    expect(cleanDisplayName('sh1tlord')).toHaveProperty('error');
    expect(cleanDisplayName('Sam\u200b')).toEqual({ name: 'Sam' });
  });
});

describe('stretched-letter matching keeps everyday words (D222)', () => {
  it('words that merely contain a short piece of a blocked word pass', () => {
    for (const ok of ['Second Isle', 'Connor', 'Bacon Bay', 'Icon', 'Economy', 'Second'])
      expect(checkText(ok, 'name'), ok).toBeNull();
  });
  it('stretched and disguised spellings are still caught', () => {
    for (const bad of ['fuuuck', 'f.u.c.k', 'sh1t', 'shiiit', 'coooon'])
      expect(checkText(bad, 'name'), bad).toBe('rude');
  });
});
