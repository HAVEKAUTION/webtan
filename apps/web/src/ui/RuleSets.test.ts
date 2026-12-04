import { beforeEach, describe, expect, it } from 'vitest';
import { standardRules } from '@webtan/protocol';
import { matchingSet, saveRuleSet, savedRuleSets } from './RuleSets';

const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
  },
});

describe('the Rules picker (D217)', () => {
  beforeEach(() => mem.clear());
  it('names the set the rules match, or none for your own rules', () => {
    expect(matchingSet(standardRules(4), 4, [])).toBe('standard');
    const own = { ...standardRules(4), victoryPoints: 11 };
    expect(matchingSet(own, 4, [])).toBeNull();
    const saved = saveRuleSet('Elevens', own);
    expect(matchingSet(own, 4, savedRuleSets())).toBe(saved.id);
  });
  it('solo compares only the rules it offers (its timer is its own)', () => {
    const solo = { ...standardRules(4), turnSeconds: 0 };
    expect(matchingSet(solo, 4, [])).not.toBe('standard');
    expect(
      matchingSet(solo, 4, [], ['victoryPoints', 'discardLimit', 'dice', 'robberToll', 'friendlyRobber']),
    ).toBe('standard');
  });
  it('junk in storage is ignored', () => {
    mem.set('webtan.rulesets.v1', '[{"id":"x","name":"bad","rules":{"victoryPoints":99}}]');
    expect(savedRuleSets()).toEqual([]);
  });
});
