/**
 * The weekly cup (custom matches item 8, D219): automatic tournaments anyone signed in can join, Clash Royale
 * style (owner 2026-12-05: "I will not run the tournaments at all, they will simply just be there for the
 * community to join into"). Each week has one cup: a map and a rule set, chosen from the date alone. You play a
 * run of matchmade games against other cup players: first place is a win, second is safe, anything lower (or
 * leaving) is a loss. A run ends at CUP_MAX_WINS wins or CUP_MAX_LOSSES losses; start another any time that week.
 * The week's board shows the best runs.
 */
import type { MapKind } from '@webtan/engine';
import { BUILT_IN_RULE_SETS, type RuleChoices } from './rulesets';

export const CUP_MAX_WINS = 5;
export const CUP_MAX_LOSSES = 3;
/** A run with this many wins earns the Cup finalist title; a full run, the champion's card and title. */
export const CUP_FINALIST_WINS = 3;

/** Monday 30 November 2026, 00:00 UTC: week 0 starts here (the same start as the featured ranked map). */
const EPOCH = Date.UTC(2026, 10, 30);
const WEEK = 7 * 24 * 60 * 60 * 1000;

export interface CupTheme {
  name: string;
  mapKind: MapKind;
  /** A built-in rule set with a turn timer (cups must finish). */
  rules: 'standard' | 'quick' | 'competitive';
}

export const CUP_THEMES: readonly CupTheme[] = [
  { name: 'Lagoon Cup', mapKind: 'shelf:lagoon', rules: 'quick' },
  { name: 'Spread Classic', mapKind: 'spread', rules: 'competitive' },
  { name: 'Twin Isles Open', mapKind: 'shelf:twin-isles', rules: 'standard' },
  { name: 'Coastline Dash', mapKind: 'shelf:long-coast', rules: 'quick' },
  { name: 'Crescent Cup', mapKind: 'shelf:crescent', rules: 'competitive' },
  { name: 'Diamond Derby', mapKind: 'shelf:diamond', rules: 'quick' },
  { name: 'Island Classic', mapKind: 'randomConstrained', rules: 'competitive' },
];

export interface Cup extends CupTheme {
  /** Unique per week, e.g. "cup-3". */
  id: string;
  startsAt: number;
  endsAt: number;
}

export function weeklyCup(now: number): Cup {
  const week = Math.floor((now - EPOCH) / WEEK);
  const n = CUP_THEMES.length;
  return {
    ...CUP_THEMES[((week % n) + n) % n]!,
    id: `cup-${week}`,
    startsAt: EPOCH + week * WEEK,
    endsAt: EPOCH + (week + 1) * WEEK,
  };
}

/** The cup's rules for a table of this many players. */
export function cupRules(cup: CupTheme, players: number): RuleChoices {
  return BUILT_IN_RULE_SETS.find((s) => s.id === cup.rules)!.rules(players);
}

export type CupOutcome = 'win' | 'safe' | 'loss';

/** First place wins; second is safe; lower, or leaving the game, is a loss. */
export function cupOutcome(place: number, abandoned: boolean): CupOutcome {
  if (abandoned) return 'loss';
  return place === 1 ? 'win' : place === 2 ? 'safe' : 'loss';
}

export interface CupRun {
  wins: number;
  losses: number;
  games: number;
  done: boolean;
}

export function addToRun(run: CupRun, outcome: CupOutcome): CupRun {
  const wins = run.wins + (outcome === 'win' ? 1 : 0);
  const losses = run.losses + (outcome === 'loss' ? 1 : 0);
  return { wins, losses, games: run.games + 1, done: wins >= CUP_MAX_WINS || losses >= CUP_MAX_LOSSES };
}
