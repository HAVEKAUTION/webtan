import { describe, expect, it } from 'vitest';
import { classicMap, createGame, resolveMap, type GameState } from '@webtan/engine';
import { botBaseMs, botPauseMs } from '../src/botPace';

const game = () => createGame({}, resolveMap(classicMap(), 'c'), 'c');
const at = (s: GameState, phase: GameState['phase']): GameState => ({ ...s, phase });

describe('bots pace like people (owner 2026-12-01)', () => {
  it('on Normal a bot never moves faster than a person could (at least about a second)', () => {
    const s = game();
    for (const ph of [
      s.phase,
      { kind: 'preRoll' as const },
      { kind: 'main' as const },
      { kind: 'discard' as const, pending: {} },
      { kind: 'moveRobber' as const, source: 'seven' as const },
    ]) {
      expect(botPauseMs(at(s, ph), 0, 900, () => 0)).toBeGreaterThanOrEqual(1000);
    }
  });

  it('first settlements take longer than a roll; Slow is slower, Fast faster; Instant stays instant', () => {
    const s = game();
    expect(botBaseMs(s, s.turn.active)).toBeGreaterThan(botBaseMs(at(s, { kind: 'preRoll' }), s.turn.active));
    const pre = at(s, { kind: 'preRoll' });
    const half = () => 0.5;
    expect(botPauseMs(pre, 0, 1500, half)).toBeGreaterThan(botPauseMs(pre, 0, 900, half));
    expect(botPauseMs(pre, 0, 350, half)).toBeLessThan(botPauseMs(pre, 0, 900, half));
    expect(botPauseMs(pre, 0, 30, half)).toBe(30);
  });
});
