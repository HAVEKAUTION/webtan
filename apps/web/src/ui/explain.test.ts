import { describe, expect, it } from 'vitest';
import { classicMap, createGame, resolveMap, viewFor } from '@webtan/engine';
import { explainVertex } from './explain';

describe('explain mode', () => {
  const s = createGame({}, resolveMap(classicMap(), 'explain'), 'explain');
  const ctx = { view: viewFor(s, 0), legal: null, seat: 0, names: (p: number) => `P${p}` };

  it('a harbour corner says what the harbour trades', () => {
    const v = s.board.vertexPort.findIndex((p) => p !== null);
    const e = explainVertex(ctx, v);
    expect(e.title).toBe('Harbour corner');
    expect(e.lines.join(' ')).toMatch(/harbour/);
  });

  it('an inland corner is just a corner', () => {
    const v = s.board.vertexPort.findIndex((p) => p === null);
    expect(explainVertex(ctx, v).title).toBe('Corner');
  });
});
