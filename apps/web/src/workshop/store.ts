/**
 * Your saved islands from the map workshop (D216): kept on this device, newest first. Drafts, not dealt boards,
 * so "any tile" and "any number" stay chance each game.
 */
import { draftProblems, type MapDraft } from '@webtan/engine';
import type { KeptItem } from '@webtan/protocol';
import { notifyChanged } from '../progress/changes';

const KEY = 'webtan.workshop.v1';
/** Islands deleted here, remembered so the account copy forgets them too (D261). */
const GONE_KEY = 'webtan.workshop.gone';
export const MAX_SAVED = 50;

export interface SavedMap {
  id: string;
  draft: MapDraft;
  /** ms since 1970, for "newest first". */
  updated: number;
}

function isDraft(d: unknown): d is MapDraft {
  if (!d || typeof d !== 'object') return false;
  const x = d as MapDraft;
  return (
    typeof x.name === 'string' &&
    Array.isArray(x.tiles) &&
    x.tiles.every((t) => t && Number.isInteger(t.q) && Number.isInteger(t.r) && typeof t.terrain === 'string')
  );
}

export function savedMaps(): SavedMap[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((m): m is SavedMap => !!m && typeof m.id === 'string' && isDraft(m.draft))
      .sort((a, b) => b.updated - a.updated);
  } catch {
    return [];
  }
}

function write(list: SavedMap[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* private mode or full: lasts this visit */
  }
  notifyChanged(); // the account keeps My islands too (D261)
}

function gone(): { id: string; updated: number }[] {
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
function writeGone(list: { id: string; updated: number }[]) {
  try {
    localStorage.setItem(GONE_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    /* lasts this visit */
  }
}

/** This device's islands and deletions, for the account (D261). */
export function keptIslands(): KeptItem[] {
  return [
    ...savedMaps().map((m) => ({ id: m.id, updated: m.updated, data: m.draft })),
    ...gone().map((g) => ({ id: g.id, updated: g.updated, deleted: true as const })),
  ];
}

/** The account's joined list replaces this device's. */
export function applyKeptIslands(items: readonly KeptItem[]) {
  const live = items
    .filter((i) => !i.deleted && isDraft(i.data))
    .map((i) => ({ id: i.id, updated: i.updated, draft: i.data as MapDraft }));
  try {
    localStorage.setItem(KEY, JSON.stringify(live.slice(0, MAX_SAVED)));
  } catch {
    /* lasts this visit */
  }
  writeGone(items.filter((i) => i.deleted).map((i) => ({ id: i.id, updated: i.updated })));
}

/** Saves (or updates, when `id` is given) a draft; returns its id. The oldest falls off past MAX_SAVED. */
export function saveMap(draft: MapDraft, id?: string, now = Date.now()): string {
  const list = savedMaps().filter((m) => m.id !== id);
  const mapId = id ?? `m${now.toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  write([{ id: mapId, draft, updated: now }, ...list].slice(0, MAX_SAVED));
  return mapId;
}

export function deleteMap(id: string, now = Date.now()) {
  writeGone([{ id, updated: now }, ...gone().filter((g) => g.id !== id)]);
  write(savedMaps().filter((m) => m.id !== id));
}

/** Saved maps that can be played now (for the Map list in New game and lobbies). */
export function playableMaps(): SavedMap[] {
  return savedMaps().filter((m) => draftProblems(m.draft).length === 0);
}
