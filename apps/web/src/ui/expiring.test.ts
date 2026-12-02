import { afterEach, describe, expect, it, vi } from 'vitest';
import { Expiring } from './expiring';

afterEach(() => vi.useRealTimers());

describe('flying cards always go away (owner 2026-12-03: a faint card stuck mid-screen)', () => {
  it('each batch leaves after its time, even when more arrive meanwhile', () => {
    vi.useFakeTimers();
    let shown: { id: string }[] = [];
    const e = new Expiring<{ id: string }>((i) => (shown = i));
    e.add([{ id: 'a' }], 1000);
    vi.advanceTimersByTime(500);
    e.add([{ id: 'b' }], 1000); // the next event, before the first batch is done
    expect(shown.map((x) => x.id)).toEqual(['a', 'b']);
    vi.advanceTimersByTime(600);
    expect(shown.map((x) => x.id)).toEqual(['b']);
    vi.advanceTimersByTime(500);
    expect(shown).toEqual([]);
  });

  it('a delayed batch starts later and still leaves', () => {
    vi.useFakeTimers();
    let shown: { id: string }[] = [];
    const e = new Expiring<{ id: string }>((i) => (shown = i));
    e.add(() => [{ id: 'p' }], 800, 300);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(300);
    expect(shown).toHaveLength(1);
    vi.advanceTimersByTime(800);
    expect(shown).toEqual([]);
  });
});
