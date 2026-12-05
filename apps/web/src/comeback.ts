/**
 * Coming-back counts (D273, docs/audit/07 section 2): do players return, and do they get through their first game?
 * Anonymous like playCounts.ts: this browser remembers the day it first opened Webtan (never sent on its own), and
 * sends a handful of one-time events, each filed under that first day, so the server can say "of the players who
 * started on 6 December, 12 came back a day or more later, 5 a week or more later". No id, no account, no address.
 *
 * Events (each at most once per browser): newPlayer, firstGame, firstFinish, secondGame, back1, back7, back30.
 * Limits: a new browser, Discord's own frame or cleared storage counts as a new player. Browsers that already played
 * before this was added are left out (no first day to file them under), so the numbers start clean.
 */
import { count } from './playCounts';

const KEY = 'webtan.visits.v1';
/** Keys only a browser that played before D273 has. */
const OLD_KEYS = ['webtan.progress.v1', 'webtan.firstGameOffered', 'webtan.save.v1', 'webtan.recent.v1'];
const BACK = [1, 7, 30] as const;

interface Visits {
  /** UTC day of the first visit, YYYY-MM-DD. */
  first: string;
  /** Played before this was added: send nothing. */
  old?: boolean;
  games: number;
  finished: number;
  sent: string[];
}

const today = (now: number) => new Date(now).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

function load(): Visits | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Visits | null;
    return v && typeof v.first === 'string' ? v : null;
  } catch {
    return null;
  }
}
function store(v: Visits) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // storage blocked: nothing is counted twice, it just isn't remembered
  }
}

/** What to send for this visit, and the updated record (pure, for tests). */
export function onVisit(v: Visits | null, now: number, playedBefore: boolean): { v: Visits; send: string[] } {
  const day = today(now);
  if (!v) {
    const fresh: Visits = { first: day, games: 0, finished: 0, sent: [] };
    if (playedBefore) return { v: { ...fresh, old: true }, send: [] };
    return { v: { ...fresh, sent: ['newPlayer'] }, send: ['newPlayer'] };
  }
  if (v.old) return { v, send: [] };
  const gap = daysBetween(v.first, day);
  const send = BACK.map((n) => `back${n}`).filter((e, i) => gap >= BACK[i]! && !v.sent.includes(e));
  return { v: { ...v, sent: [...v.sent, ...send] }, send };
}

/** A game started or finished in this browser. */
export function onGame(v: Visits, what: 'start' | 'finish'): { v: Visits; send: string[] } {
  if (v.old) return { v, send: [] };
  const next = { ...v, sent: [...v.sent] };
  const send: string[] = [];
  const once = (e: string) => {
    if (next.sent.includes(e)) return;
    next.sent.push(e);
    send.push(e);
  };
  if (what === 'start') {
    next.games++;
    if (next.games >= 1) once('firstGame');
    if (next.games >= 2) once('secondGame');
  } else {
    next.finished++;
    once('firstFinish');
  }
  return { v: next, send };
}

function apply(r: { v: Visits; send: string[] }) {
  store(r.v);
  for (const e of r.send) count(e as Parameters<typeof count>[0], `comeback:${e}`, r.v.first);
}

/** Once per page load, from main.tsx (before anything else writes to storage). */
export function countVisit() {
  let playedBefore: boolean;
  try {
    playedBefore = OLD_KEYS.some((k) => localStorage.getItem(k) !== null);
  } catch {
    return; // no storage: nothing to remember a first day in
  }
  apply(onVisit(load(), Date.now(), playedBefore));
}

export function countGame(what: 'start' | 'finish') {
  const v = load();
  if (v) apply(onGame(v, what));
}
