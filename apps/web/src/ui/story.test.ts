import { describe, expect, it } from 'vitest';
import { heuristicBot, playBotGame, replay, type GameEvent } from '@webtan/engine';
import { gameStory } from './story';

const names = (p: number) => `P${p}`;

describe('the story of the game', () => {
  it('tells a few true sentences about a whole bot game', () => {
    const { log, state } = playBotGame({
      seed: 'story-1',
      bots: [heuristicBot, heuristicBot, heuristicBot, heuristicBot],
    });
    expect(state.winner).not.toBeNull();
    const lines = gameStory(replay(log).events, names);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    expect(lines.length).toBeLessThanOrEqual(6);
    expect(lines[0]).toMatch(/^\d+ turns, \d+ rolls\./);
  });

  it('names the thief who robbed that player most, not someone else', () => {
    const steal = (thief: number, victim: number): GameEvent => ({
      type: 'CardStolen',
      thief,
      victim,
      resource: 'ore',
      random: false,
    });
    const lines = gameStory(
      [
        steal(1, 2),
        steal(1, 2),
        steal(3, 0),
        steal(3, 0),
        steal(3, 0),
        steal(3, 1),
        steal(3, 1),
        steal(3, 1),
        steal(2, 0),
      ],
      names,
    );
    // P0 was robbed 4 times (3 by P3); P1's 3 robberies don't matter
    expect(lines).toContain('P0 was robbed 4 times, 3 of them by P3.');
  });
});
