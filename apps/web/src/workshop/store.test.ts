import { beforeEach, describe, expect, it } from 'vitest';
import { blankDraft } from '@webtan/engine';
import { deleteMap, MAX_SAVED, playableMaps, saveMap, savedMaps } from './store';

const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  },
});

describe('workshop saved maps (D216)', () => {
  beforeEach(() => localStorage.clear());
  it('saves newest first, updates in place, deletes', () => {
    const a = saveMap(blankDraft('A'), undefined, 1);
    saveMap(blankDraft('B'), undefined, 2);
    expect(savedMaps().map((m) => m.draft.name)).toEqual(['B', 'A']);
    saveMap(blankDraft('A2'), a, 3);
    expect(savedMaps().map((m) => m.draft.name)).toEqual(['A2', 'B']);
    deleteMap(a);
    expect(savedMaps().map((m) => m.draft.name)).toEqual(['B']);
  });
  it('keeps at most MAX_SAVED, ignores junk, lists only playable maps for the Map list', () => {
    for (let i = 0; i < MAX_SAVED + 3; i++) saveMap(blankDraft(`m${i}`), undefined, i);
    expect(savedMaps()).toHaveLength(MAX_SAVED);
    localStorage.setItem('webtan.workshop.v1', '[{"id":"x","draft":{"name":1}}, 5]');
    expect(savedMaps()).toEqual([]);
    saveMap({ name: 'tiny', tiles: blankDraft().tiles.slice(0, 3) });
    saveMap(blankDraft('ok'));
    expect(playableMaps().map((m) => m.draft.name)).toEqual(['ok']);
  });
});
