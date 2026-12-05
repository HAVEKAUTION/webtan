import { describe, expect, it } from 'vitest';
import { checkText, cleanDisplayName, clipChars, stripInvisible } from './moderation';

describe('names others see (security check D263)', () => {
  it('a name made only of invisible or blank-looking characters is refused', () => {
    for (const blank of ['ㅤㅤㅤ', '​​', '⠀⠀⠀', 'ᅟᅠ', '⁦⁩'])
      expect(cleanDisplayName(blank)).toHaveProperty('error');
  });
  it('direction tricks are removed, so a name cannot show backwards', () => {
    expect(stripInvisible('Ann‮evil')).toBe('Annevil');
    expect(stripInvisible('Bo⁧b⁩')).toBe('Bob');
    expect(stripInvisible('Sam­⁠﻿my')).toBe('Sammy');
  });
  it('emoji and other two-part characters count once and are never cut in half', () => {
    expect(cleanDisplayName('🙂🙂')).toEqual({ name: '🙂🙂' });
    expect(clipChars('ab🙂cd', 3)).toBe('ab🙂');
  });
  it('invisible characters cannot sneak a rude or reserved name past the filter', () => {
    expect(cleanDisplayName('W​ebtan')).toHaveProperty('error');
    expect(checkText(stripInvisible('Ad⁠min'), 'name')).not.toBeNull();
  });
});
