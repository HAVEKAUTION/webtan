import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_RULE_SETS,
  DEFAULT_ROOM_OPTIONS,
  pickRules,
  sameRules,
  standardRules,
  validRules,
} from './index';

describe('rule sets (D217)', () => {
  it('a new table plays the Standard set', () => {
    expect(sameRules(pickRules(DEFAULT_ROOM_OPTIONS), standardRules(4))).toBe(true);
  });
  it('every built-in set is valid for every table size, and no two are the same', () => {
    for (const p of [2, 3, 4, 5, 6]) {
      const all = BUILT_IN_RULE_SETS.map((s) => s.rules(p));
      for (const r of all) expect(validRules(r)).toBe(true);
      for (let i = 0; i < all.length; i++)
        for (let j = i + 1; j < all.length; j++) expect(sameRules(all[i]!, all[j]!)).toBe(false);
    }
  });
  it('the duel keeps its own points and discard limit (RULES §1.9)', () => {
    expect(standardRules(2)).toMatchObject({ victoryPoints: 15, discardLimit: 9, friendlyRobber: true });
  });
  it('a hand-edited saved set with a bad value is refused', () => {
    expect(validRules({ ...standardRules(4), victoryPoints: 99 })).toBe(false);
    expect(validRules({ ...standardRules(4), turnSeconds: 7 })).toBe(false);
    expect(validRules({ ...standardRules(4), dice: 'loaded' })).toBe(false);
    expect(validRules(null)).toBe(false);
  });
});
