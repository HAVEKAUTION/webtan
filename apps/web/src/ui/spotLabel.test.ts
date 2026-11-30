import { describe, expect, it } from 'vitest';
import { classicMap, createGame, resolveMap, viewFor } from '@webtan/engine';
import { edgeLabel, hexLabel, vertexLabel } from './spotLabel';

describe('spoken board spots (keyboard play)', () => {
  const s = createGame({}, resolveMap(classicMap(), 'labels'), 'labels');
  const view = viewFor(s, 0);
  it('names every corner, edge and tile with its terrain and number', () => {
    const topo = view.board.topology;
    for (let v = 0; v < topo.vertexHexes.length; v++)
      expect(vertexLabel(view, v)).toMatch(/^Corner touching \w/);
    for (let e = 0; e < topo.edgeHexes.length; e++)
      expect(edgeLabel(view, e)).toMatch(/^(Coast edge of|Edge between) \w/);
    const h = view.board.hexes.findIndex((x) => x.number === 8);
    expect(hexLabel(view, h)).toMatch(/^Tile (Forest|Hills|Pasture|Fields|Mountains) 8$/);
    const harbourCorner = view.board.vertexPort.findIndex((p) => p !== null && p !== undefined);
    expect(vertexLabel(view, harbourCorner)).toMatch(/\(harbour (3:1|2:1 \w+)\)$/);
  });
});
