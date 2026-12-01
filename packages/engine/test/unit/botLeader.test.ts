import { describe, expect, it } from 'vitest';
import { isLeader } from '../../src/bots/heuristic';
import type { PlayerView } from '../../src';

const view = (points: number[]) =>
  ({
    players: points.map((publicPoints) => ({ publicPoints })),
    config: { victoryPoints: 10 },
  }) as unknown as Pick<PlayerView, 'players' | 'config'>;

describe('bots never feed the leader (owner 2026-12-01)', () => {
  it('refuses whoever is alone in front on 4 or more points', () => {
    expect(isLeader(view([5, 3, 3]), 0)).toBe(true);
    expect(isLeader(view([3, 2, 2]), 0)).toBe(false); // early lead: still fine
    expect(isLeader(view([5, 5, 3]), 0)).toBe(false); // shared lead
  });
  it('refuses anyone two points from winning, even when tied', () => {
    expect(isLeader(view([8, 8, 2]), 1)).toBe(true);
    expect(isLeader(view([7, 8, 2]), 0)).toBe(false);
  });
});
