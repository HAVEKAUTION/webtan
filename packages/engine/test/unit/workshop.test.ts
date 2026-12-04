import { describe, expect, it } from 'vitest';
import {
  blankDraft,
  boardFairness,
  decodeMap,
  draftFromMap,
  draftProblems,
  encodeMap,
  finishDraft,
  generateMap,
  generateShelfMap,
  heuristicBot,
  playBotGame,
  type MapDraft,
} from '../../src';

describe('map workshop (D216)', () => {
  it('a blank draft (all tiles and numbers left to chance) deals a fair, valid board, the same for the same seed', () => {
    const d = blankDraft();
    const a = finishDraft(d, 's1');
    expect(a.problems).toEqual([]);
    expect(encodeMap(a.map!)).toBe(encodeMap(finishDraft(d, 's1').map!));
    expect(encodeMap(a.map!)).not.toBe(encodeMap(finishDraft(d, 's2').map!));
    let fair = 0;
    for (let i = 0; i < 20; i++) if (boardFairness(finishDraft(d, `f${i}`).map!).rating === 'fair') fair++;
    expect(fair).toBeGreaterThanOrEqual(17);
  });

  it('painted tiles and set numbers are kept exactly; the rest is dealt', () => {
    const d = blankDraft();
    d.tiles[0] = { ...d.tiles[0]!, terrain: 'mountains', number: 6 };
    d.tiles[5] = { q: d.tiles[5]!.q, r: d.tiles[5]!.r, terrain: 'desert' };
    for (let i = 0; i < 10; i++) {
      const m = finishDraft(d, `k${i}`).map!;
      const at = (t: { q: number; r: number }) => m.hexes.find((h) => h.q === t.q && h.r === t.r)!;
      expect(at(d.tiles[0]!)).toMatchObject({ terrain: 'mountains', number: 6 });
      expect(at(d.tiles[5]!).terrain).toBe('desert');
      expect(at(d.tiles[5]!).number).toBeUndefined();
    }
  });

  it('says in plain words what stops a draft', () => {
    expect(draftProblems({ name: 'x', tiles: blankDraft().tiles.slice(0, 5) })[0]).toMatch(/at least 10/);
    const noOre: MapDraft = {
      name: 'x',
      tiles: blankDraft().tiles.map((t) => ({ ...t, terrain: 'forest' as const })),
    };
    expect(draftProblems(noOre).join(' ')).toMatch(/no Mountains tile/);
    const far: MapDraft = { name: 'x', tiles: [...blankDraft().tiles, { q: 9, r: 0, terrain: 'random' }] };
    expect(draftProblems(far).join(' ')).toMatch(/off the edge/);
    expect(finishDraft(noOre, 'a').map).toBeNull();
  });

  it('any board (generated, shelf, or from a code) opens in the workshop unchanged', () => {
    for (const map of [generateMap('randomConstrained', 'w'), generateShelfMap('lagoon', 'w')]) {
      const d = draftFromMap(map, 'copy');
      const back = finishDraft(d, 'any').map!;
      const tiles = (m: typeof map) =>
        m.hexes
          .map((h) => `${h.q},${h.r},${h.terrain},${h.number ?? ''}`)
          .sort()
          .join('|');
      expect(tiles(back)).toBe(tiles(map));
    }
  });

  it('a big two-island workshop board round-trips as a code and bots finish a game on it', () => {
    const d = blankDraft('two', 2);
    d.tiles = d.tiles.flatMap((t) => [
      { ...t, q: t.q - 3 },
      { ...t, q: t.q + 3, r: t.r },
    ]);
    // the islands overlap in the middle column: keep one tile per spot
    const seen = new Set<string>();
    d.tiles = d.tiles.filter((t) => !seen.has(`${t.q},${t.r}`) && !!seen.add(`${t.q},${t.r}`));
    const m = finishDraft(d, 'g').map!;
    expect(encodeMap(decodeMap(encodeMap(m))!)).toBe(encodeMap(m));
    const g = playBotGame({ seed: 'g', bots: [heuristicBot], map: m, config: { playerCount: 5 } });
    expect(g.failure).toBeUndefined();
  }, 60000);
});
