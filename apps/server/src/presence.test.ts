import { describe, expect, it } from 'vitest';
import { Presence, STALE_MS } from './presence';

const A = 'device-aaaaaaaaaaaaaaaa';
const B = 'device-bbbbbbbbbbbbbbbb';

describe('one place at a time (D252)', () => {
  it('a second place is told where the account is in use, and can take over', () => {
    let t = 0;
    const p = new Presence(() => t);
    expect(p.here('acc', A, 'web')).toEqual({ ok: true });
    expect(p.here('acc', B, 'discord')).toEqual({ ok: false, where: 'web' });
    expect(p.here('acc', B, 'discord', true)).toEqual({ ok: true });
    // the browser's next check-in learns it lost the account
    t += 20_000;
    expect(p.here('acc', A, 'web')).toEqual({ ok: false, where: 'discord' });
  });

  it('taking over closes the game connection of the old place, not the new one', () => {
    const p = new Presence(() => 0);
    const kicked: string[] = [];
    p.here('acc', A, 'web');
    p.attach('acc', A, () => kicked.push('A'));
    p.attach('acc', B, () => kicked.push('B'));
    p.here('acc', B, 'discord', true);
    expect(kicked).toEqual(['A']);
  });

  it('a closed or crashed place lets go: at once on leave, after a minute without check-ins', () => {
    let t = 0;
    const p = new Presence(() => t);
    p.here('acc', A, 'web');
    p.leave(A);
    expect(p.here('acc', B, 'discord').ok).toBe(true);
    t += STALE_MS;
    expect(p.here('acc', A, 'web').ok).toBe(true);
  });

  it('a game connection may only play for the place that holds the account', () => {
    const p = new Presence(() => 0);
    p.here('acc', A, 'web');
    expect(p.mayPlay('acc', A, 'web')).toBe(true);
    expect(p.mayPlay('acc', B, 'discord')).toBe(false);
    expect(p.mayPlay('acc', undefined, 'web')).toBe(false); // an old page without an id, while A is active
    expect(p.mayPlay('other', undefined, 'web')).toBe(true);
    expect(p.mayPlay('fresh', B, 'discord')).toBe(true); // nobody held it: B now does
    expect(p.here('fresh', A, 'web')).toEqual({ ok: false, where: 'discord' });
  });

  it('only real-looking device ids are accepted', () => {
    expect(Presence.validDevice(A)).toBe(true);
    expect(Presence.validDevice('short')).toBe(false);
    expect(Presence.validDevice('x'.repeat(65))).toBe(false);
  });
});
