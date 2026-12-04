/**
 * Rule sets (custom matches item 6, D217): a table's rules under one name, so a group's house rules are one pick
 * away. The built-in sets follow the formats players ask for most; your own are kept on your device (web). Rules
 * only: the map has its own picker.
 */
import type { RoomOptions } from './index';
import { TURN_SECONDS_CHOICES } from './clock';

export type RuleChoices = Pick<
  RoomOptions,
  | 'victoryPoints'
  | 'discardLimit'
  | 'dice'
  | 'robberToll'
  | 'friendlyRobber'
  | 'robberSteal'
  | 'turnSeconds'
  | 'cardTracker'
  | 'pairedExtremes'
  | 'startingResources'
  | 'devCardMix'
  | 'seatBidding'
>;
export const RULE_FIELDS: readonly (keyof RuleChoices)[] = [
  'victoryPoints',
  'discardLimit',
  'dice',
  'robberToll',
  'friendlyRobber',
  'robberSteal',
  'turnSeconds',
  'cardTracker',
  'pairedExtremes',
  'startingResources',
  'devCardMix',
  'seatBidding',
];

export interface RuleSet {
  id: string;
  name: string;
  blurb: string;
  /** The rules for a table of this many players (the duel keeps its own points and discard limit). */
  rules: (players: number) => RuleChoices;
}

/** The standard game for this many players (RULES §1.9 for the duel). */
export function standardRules(players: number, turnSeconds = 90): RuleChoices {
  const duel = players === 2;
  return {
    victoryPoints: duel ? 15 : 10,
    discardLimit: duel ? 9 : 7,
    dice: 'random',
    robberToll: false,
    friendlyRobber: duel,
    robberSteal: 'choose',
    turnSeconds,
    cardTracker: false,
    pairedExtremes: false,
    startingResources: 'second',
    devCardMix: null,
    seatBidding: false,
  };
}

export const BUILT_IN_RULE_SETS: readonly RuleSet[] = [
  { id: 'standard', name: 'Standard', blurb: 'The usual game.', rules: (p) => standardRules(p) },
  {
    id: 'quick',
    name: 'Quick game',
    blurb: 'Fewer points to win, balanced dice and short turns: about half an hour.',
    rules: (p) => ({
      ...standardRules(p, 60),
      victoryPoints: p === 2 ? 11 : 8,
      dice: 'balanced',
    }),
  },
  {
    id: 'friendly',
    name: 'Friendly',
    blurb:
      'For new players: small players are safe from the robber, less dice luck, the card tracker, no timer.',
    rules: (p) => ({
      ...standardRules(p, 0),
      friendlyRobber: true,
      dice: 'balanced',
      cardTracker: true,
    }),
  },
  {
    id: 'competitive',
    name: 'Competitive',
    blurb: 'Standard rules on a 60 second clock, as ranked and tournaments play.',
    rules: (p) => standardRules(p, 60),
  },
  {
    id: 'long',
    name: 'Long game',
    blurb: 'First to 13 with no timer: room for big plans.',
    rules: (p) => ({ ...standardRules(p, 0), victoryPoints: p === 2 ? 18 : 13 }),
  },
];

/** A set you saved: fixed values, the same whatever the table size. */
export interface SavedRuleSet {
  id: string;
  name: string;
  rules: RuleChoices;
}

export function pickRules(o: RuleChoices): RuleChoices {
  return Object.fromEntries(RULE_FIELDS.map((k) => [k, o[k]])) as unknown as RuleChoices;
}

/** Do these choices match the rules? Only `fields` are compared (solo setups don't offer every rule). */
export function sameRules(
  a: RuleChoices,
  b: RuleChoices,
  fields: readonly (keyof RuleChoices)[] = RULE_FIELDS,
) {
  // the own deck is an object: compare its counts (missing on sets saved before D220 = standard)
  return fields.every((k) => JSON.stringify(a[k] ?? null) === JSON.stringify(b[k] ?? null));
}

/** How many rules differ from the standard game for this many players (setup tab label, D223). */
export function changedRules(r: RuleChoices, players: number, turnSeconds?: number): number {
  const std = standardRules(players, turnSeconds ?? r.turnSeconds);
  return RULE_FIELDS.filter((k) => JSON.stringify(r[k] ?? null) !== JSON.stringify(std[k] ?? null)).length;
}

/** Saved sets are checked field by field, so a hand-edited or old entry can never set a bad rule. */
export function validRules(x: unknown): x is RuleChoices {
  if (!x || typeof x !== 'object') return false;
  const r = x as RuleChoices;
  return (
    Number.isInteger(r.victoryPoints) &&
    r.victoryPoints >= 3 &&
    r.victoryPoints <= 20 &&
    (r.discardLimit === 7 || r.discardLimit === 9) &&
    (r.dice === 'random' || r.dice === 'balanced') &&
    typeof r.robberToll === 'boolean' &&
    typeof r.friendlyRobber === 'boolean' &&
    (r.robberSteal === 'choose' || r.robberSteal === 'random') &&
    (TURN_SECONDS_CHOICES as readonly number[]).includes(r.turnSeconds) &&
    typeof r.cardTracker === 'boolean' &&
    // added in D220: older saved sets lack them (standard)
    (r.pairedExtremes === undefined || typeof r.pairedExtremes === 'boolean') &&
    (r.startingResources === undefined ||
      r.startingResources === 'second' ||
      r.startingResources === 'both') &&
    (r.devCardMix === undefined || r.devCardMix === null || validDeck(r.devCardMix)) &&
    (r.seatBidding === undefined || typeof r.seatBidding === 'boolean')
  );
}

const DECK_KINDS = ['knight', 'roadBuilding', 'yearOfPlenty', 'monopoly', 'victoryPoint'] as const;
/** The engine's limits for a table's own deck (D220): 0-25 of each kind, at most 50 cards. */
export function validDeck(d: unknown): boolean {
  if (!d || typeof d !== 'object') return false;
  const x = d as Record<string, unknown>;
  if (Object.keys(x).some((k) => !(DECK_KINDS as readonly string[]).includes(k))) return false;
  const n = DECK_KINDS.map((k) => x[k]);
  return (
    n.every((v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 25) &&
    n.reduce((a: number, v) => a + (v as number), 0) <= 50
  );
}
