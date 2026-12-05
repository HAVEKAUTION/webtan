/**
 * The Rules picker (custom matches item 6, D217): one select that applies a whole rule set, and shows which set
 * the table's rules match (or "Your own rules"). Your own sets are saved on this device.
 */
import { useState } from 'react';
import {
  BUILT_IN_RULE_SETS,
  RULE_FIELDS,
  pickRules,
  sameRules,
  validRules,
  type RuleChoices,
  type SavedRuleSet,
} from '@webtan/protocol';
import type { KeptItem } from '@webtan/protocol';
import { Select } from './Select';
import { notifyChanged } from '../progress/changes';

const KEY = 'webtan.rulesets.v1';
const GONE_KEY = 'webtan.rulesets.gone';
/** A saved set's last change (sets saved before D261 have none: they count as oldest). */
type Stamped = SavedRuleSet & { updated?: number };
export const MAX_RULE_SETS = 20;

export function savedRuleSets(): SavedRuleSet[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (s): s is SavedRuleSet =>
        !!s && typeof s.id === 'string' && typeof s.name === 'string' && validRules(s.rules),
    );
  } catch {
    return [];
  }
}
function writeSets(list: Stamped[], quiet = false) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_RULE_SETS)));
  } catch {
    /* private mode */
  }
  if (!quiet) notifyChanged(); // the account keeps saved rule sets too (D261)
}
function goneSets(): { id: string; updated: number }[] {
  try {
    const raw = JSON.parse(localStorage.getItem(GONE_KEY) ?? '[]') as unknown;
    return Array.isArray(raw)
      ? raw.filter(
          (g): g is { id: string; updated: number } =>
            typeof g?.id === 'string' && Number.isFinite(g?.updated),
        )
      : [];
  } catch {
    return [];
  }
}
function writeGoneSets(list: { id: string; updated: number }[]) {
  try {
    localStorage.setItem(GONE_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    /* lasts this visit */
  }
}

/** This device's rule sets and deletions, for the account (D261). */
export function keptRuleSets(): KeptItem[] {
  return [
    ...(savedRuleSets() as Stamped[]).map((s) => ({
      id: s.id,
      updated: s.updated ?? 0,
      data: { name: s.name, rules: s.rules },
    })),
    ...goneSets().map((g) => ({ id: g.id, updated: g.updated, deleted: true as const })),
  ];
}

/** The account's joined list replaces this device's. */
export function applyKeptRuleSets(items: readonly KeptItem[]) {
  const live: Stamped[] = [];
  for (const i of items) {
    const d = i.data as { name?: unknown; rules?: unknown } | undefined;
    if (i.deleted || !d || typeof d.name !== 'string' || !validRules(d.rules)) continue;
    live.push({ id: i.id, name: d.name.slice(0, 30), rules: pickRules(d.rules), updated: i.updated });
  }
  writeSets(live, true);
  writeGoneSets(items.filter((i) => i.deleted).map((i) => ({ id: i.id, updated: i.updated })));
}
export function saveRuleSet(name: string, rules: RuleChoices): SavedRuleSet {
  const now = Date.now();
  const set: Stamped = {
    id: `r${now.toString(36)}`,
    name: name.trim().slice(0, 30) || 'My rules',
    rules: pickRules(rules),
    updated: now,
  };
  const replaced = savedRuleSets().filter((s) => s.name === set.name);
  if (replaced.length) writeGoneSets([...replaced.map((s) => ({ id: s.id, updated: now })), ...goneSets()]);
  writeSets([set, ...savedRuleSets().filter((s) => s.name !== set.name)]);
  return set;
}
export function deleteRuleSet(id: string) {
  writeGoneSets([{ id, updated: Date.now() }, ...goneSets().filter((g) => g.id !== id)]);
  writeSets(savedRuleSets().filter((s) => s.id !== id));
}

/** Which set (built-in or yours) these rules are, or null for "your own rules". */
export function matchingSet(
  rules: RuleChoices,
  players: number,
  mine: readonly SavedRuleSet[],
  fields: readonly (keyof RuleChoices)[] = RULE_FIELDS,
): string | null {
  const built = BUILT_IN_RULE_SETS.find((s) => sameRules(s.rules(players), rules, fields));
  if (built) return built.id;
  return mine.find((s) => sameRules(s.rules, rules, fields))?.id ?? null;
}

export function RuleSetPicker({
  rules,
  players,
  onApply,
  fields = RULE_FIELDS,
  disabled,
}: {
  rules: RuleChoices;
  players: number;
  onApply: (r: RuleChoices) => void;
  /** The rules this setup offers (solo has no card tracker or random steals). */
  fields?: readonly (keyof RuleChoices)[];
  disabled?: boolean;
}) {
  const [mine, setMine] = useState(savedRuleSets);
  const [naming, setNaming] = useState<string | null>(null);
  const current = matchingSet(rules, players, mine, fields);
  const built = BUILT_IN_RULE_SETS.find((s) => s.id === current);
  const own = mine.find((s) => s.id === current);
  return (
    <div className="rule-sets">
      <label>
        Rules{' '}
        <Select
          value={current ?? 'own'}
          disabled={disabled}
          onChange={(e) => {
            const b = BUILT_IN_RULE_SETS.find((s) => s.id === e.target.value);
            const m = mine.find((s) => s.id === e.target.value);
            if (b) onApply(b.rules(players));
            else if (m) onApply(m.rules);
          }}
        >
          {current === null && <option value="own">Your own rules</option>}
          {BUILT_IN_RULE_SETS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          {mine.length > 0 && (
            <optgroup label="Saved">
              {mine.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </optgroup>
          )}
        </Select>
      </label>
      {built && <p className="setup-note">{built.blurb}</p>}
      {!disabled && current === null && naming === null && (
        <button className="small" onClick={() => setNaming('')}>
          Save these rules
        </button>
      )}
      {!disabled && own && (
        <button
          className="small"
          onClick={() => {
            deleteRuleSet(own.id);
            setMine(savedRuleSets());
          }}
        >
          Forget this set
        </button>
      )}
      {naming !== null && (
        <form
          className="rule-set-name"
          onSubmit={(e) => {
            e.preventDefault();
            saveRuleSet(naming, rules);
            setMine(savedRuleSets());
            setNaming(null);
          }}
        >
          <input
            autoFocus
            aria-label="Rule set name"
            placeholder="e.g. Friday night rules"
            maxLength={30}
            value={naming}
            onChange={(e) => setNaming(e.target.value)}
          />
          <button className="primary small" type="submit">
            Save
          </button>
          <button className="small" type="button" onClick={() => setNaming(null)}>
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
