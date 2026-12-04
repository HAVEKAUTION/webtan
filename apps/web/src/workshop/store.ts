/**
 * Your saved islands from the map workshop (D216): kept on this device, newest first. Drafts, not dealt boards,
 * so "any tile" and "any number" stay chance each game.
 */
import { draftProblems, type MapDraft } from '@webtan/engine';

const KEY = 'webtan.workshop.v1';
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
}

/** Saves (or updates, when `id` is given) a draft; returns its id. The oldest falls off past MAX_SAVED. */
export function saveMap(draft: MapDraft, id?: string, now = Date.now()): string {
  const list = savedMaps().filter((m) => m.id !== id);
  const mapId = id ?? `m${now.toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  write([{ id: mapId, draft, updated: now }, ...list].slice(0, MAX_SAVED));
  return mapId;
}

export function deleteMap(id: string) {
  write(savedMaps().filter((m) => m.id !== id));
}

/** Saved maps that can be played now (for the Map list in New game and lobbies). */
export function playableMaps(): SavedMap[] {
  return savedMaps().filter((m) => draftProblems(m.draft).length === 0);
}
