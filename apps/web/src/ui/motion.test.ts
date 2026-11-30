import { describe, expect, it } from 'vitest';
import { isStill } from './motion';

describe('motion setting (owner 2026-12-01)', () => {
  it('follows the device by default, and Full or Still override it', () => {
    expect(isStill('auto', false)).toBe(false);
    expect(isStill('auto', true)).toBe(true);
    expect(isStill('full', true)).toBe(false);
    expect(isStill('still', false)).toBe(true);
  });
});
