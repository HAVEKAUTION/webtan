import { describe, expect, it } from 'vitest';
import { PAUSE_MS, PAUSES_PER_GAME, PauseVote, VOTE_MS } from './pause';

describe('vote to pause (owner 2026-12-03, D165)', () => {
  it('pauses only when every person says yes; one no ends the vote', () => {
    const p = new PauseVote();
    expect(p.ask(0, [0, 1, 2], 0)).toBeNull();
    expect(p.info?.state).toBe('vote');
    p.vote(1, true, [0, 1, 2], 1);
    expect(p.paused).toBe(false);
    p.vote(2, true, [0, 1, 2], 2);
    expect(p.paused).toBe(true);
    expect(p.resume(1, [0, 1, 2])).toBeNull();
    expect(p.paused).toBe(false);

    expect(p.ask(1, [0, 1, 2], 10)).toBeNull();
    p.vote(2, false, [0, 1, 2], 11);
    expect(p.info).toBeNull();
  });

  it('alone against bots, asking pauses at once', () => {
    const p = new PauseVote();
    p.ask(0, [0], 0);
    expect(p.paused).toBe(true);
  });

  it("can't stall a game: votes and pauses run out, and each player has a few a game", () => {
    const p = new PauseVote();
    p.ask(0, [0, 1], 0);
    expect(p.tick(VOTE_MS)).toBe(true);
    expect(p.info).toBeNull();
    p.ask(0, [0, 1], VOTE_MS);
    p.vote(1, true, [0, 1], VOTE_MS);
    expect(p.paused).toBe(true);
    expect(p.tick(VOTE_MS + PAUSE_MS)).toBe(true);
    expect(p.paused).toBe(false);
    expect(PAUSES_PER_GAME).toBe(2);
    expect(p.ask(0, [0, 1], VOTE_MS + PAUSE_MS)).toMatch(/used your/);
    expect(p.ask(1, [0, 1], VOTE_MS + PAUSE_MS)).toBeNull(); // others still have theirs
    p.reset();
    p.info = null;
    expect(p.ask(0, [0, 1], 0)).toBeNull(); // a new game gives them back
  });

  it('watchers and bots have no say', () => {
    const p = new PauseVote();
    expect(p.ask(3, [0, 1], 0)).toMatch(/Only players/);
    p.ask(0, [0, 1], 0);
    expect(p.vote(3, true, [0, 1], 1)).toMatch(/Only players/);
  });
});
