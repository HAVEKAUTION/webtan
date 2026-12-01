import { describe, expect, it } from 'vitest';
import { classicMap, createGame, resolveMap, viewFor, type GameEvent } from '@webtan/engine';
import { harbourFor } from './harbourFor';

describe('a harbour trade finds its harbour (owner 2026-12-01: ships pick up the goods)', () => {
  const view = viewFor(createGame({}, resolveMap(classicMap(), 'ships'), 'ships'), 0);
  const ports = view.board.ports;
  const trade = (giveCount: number, give: string = 'brick'): GameEvent =>
    ({ type: 'BankTraded', player: 0, give, giveCount, get: 'ore' }) as GameEvent;

  it('2:1 goes to that resource harbour, 3:1 to an any harbour, 4:1 to none', () => {
    const res = ports.find((p) => p.type !== 'any')!.type;
    expect(ports[harbourFor(view, trade(2, res))!]!.type).toBe(res);
    expect(ports[harbourFor(view, trade(3, 'brick'))!]!.type).toBe('any');
    expect(harbourFor(view, trade(4))).toBeNull();
  });

  it('prefers the harbour beside the trader', () => {
    const anyPorts = ports.map((p, i) => ({ p, i })).filter(({ p }) => p.type === 'any');
    const last = anyPorts[anyPorts.length - 1]!;
    const vertices = view.vertices.slice();
    vertices[last.p.vertices[0]] = { owner: 0, kind: 'settlement' };
    expect(harbourFor({ ...view, vertices }, trade(3, 'brick'))).toBe(last.i);
  });
});
