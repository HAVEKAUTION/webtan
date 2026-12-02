import { describe, expect, it } from 'vitest';
import { Matchmaker, STALE_MS, THREE_AFTER_MS } from './queue';

function setup() {
  const tables: string[][] = [];
  const mm = new Matchmaker((ids) => {
    tables.push(ids);
    return `T${tables.length}`;
  });
  return { mm, tables };
}

describe('ranked matchmaking (RELEASE_PLAN 1.4, D161)', () => {
  it('four players of similar rating get a table together, and each is told where to go', () => {
    const { mm, tables } = setup();
    for (const [id, r] of [
      ['a', 1200],
      ['b', 1250],
      ['c', 1180],
      ['d', 1300],
    ] as const)
      mm.join(id, r, 0);
    mm.tick(1000);
    expect(tables).toHaveLength(1);
    expect(new Set(tables[0])).toEqual(new Set(['a', 'b', 'c', 'd']));
    expect(mm.status('a', 1000)).toEqual({ state: 'found', table: 'T1' });
    expect(mm.size).toBe(0);
  });

  it('a player far from everyone in rating is not pulled into a table early', () => {
    const { mm, tables } = setup();
    for (const [id, r] of [
      ['a', 1000],
      ['b', 1050],
      ['c', 1100],
      ['d', 1900],
    ] as const)
      mm.join(id, r, 0);
    mm.tick(1000);
    expect(tables).toHaveLength(0); // no four within ±150
    for (let t = 5000; t <= THREE_AFTER_MS; t += 5000) {
      for (const id of ['a', 'b', 'c', 'd']) mm.status(id, t);
      mm.tick(t);
    }
    expect(tables).toHaveLength(1);
    expect(new Set(tables[0])).toEqual(new Set(['a', 'b', 'c'])); // d (800 away) keeps waiting
    expect(mm.status('d', THREE_AFTER_MS)?.state).toBe('waiting');
  });

  it('three players are enough after a minute', () => {
    const { mm, tables } = setup();
    for (const id of ['a', 'b', 'c']) mm.join(id, 1200, 0);
    for (let t = 5000; t < THREE_AFTER_MS; t += 5000) {
      for (const id of ['a', 'b', 'c']) mm.status(id, t);
      mm.tick(t);
    }
    expect(tables).toHaveLength(0);
    for (const id of ['a', 'b', 'c']) mm.status(id, THREE_AFTER_MS);
    mm.tick(THREE_AFTER_MS);
    expect(tables[0]).toHaveLength(3);
  });

  it('someone who closed the page is dropped and never put at a table', () => {
    const { mm, tables } = setup();
    for (const id of ['a', 'b', 'c', 'gone']) mm.join(id, 1200, 0);
    for (const id of ['a', 'b', 'c']) mm.status(id, STALE_MS);
    mm.tick(STALE_MS + 1000); // 'gone' never asked again
    expect(tables).toHaveLength(0);
    expect(mm.status('gone', STALE_MS + 1000)).toBeNull();
  });

  it('leaving the queue is free and immediate', () => {
    const { mm, tables } = setup();
    for (const id of ['a', 'b', 'c', 'd']) mm.join(id, 1200, 0);
    mm.leave('d');
    mm.tick(1000);
    expect(tables).toHaveLength(0);
    expect(mm.status('d', 1000)).toBeNull();
  });

  it('a full server makes no table and keeps everyone waiting', () => {
    const mm = new Matchmaker(() => null);
    for (const id of ['a', 'b', 'c', 'd']) mm.join(id, 1200, 0);
    mm.tick(1000);
    expect(mm.status('a', 1000)?.state).toBe('waiting');
  });
});
