import { describe, expect, it } from 'vitest';
import { DISCORD_SHARED, PerKeyLimit, SHARED_FACTOR, rateKey } from './rateLimit';

describe('players behind Discord share its addresses (D249)', () => {
  const discord = { origin: 'https://123456789012.discordsays.com' };
  it('a signed-in Discord player is counted on their own, not with everyone in Discord', () => {
    expect(rateKey('1.2.3.4', {}, () => 'acc1')).toBe('1.2.3.4');
    expect(rateKey('1.2.3.4', discord, () => 'acc1')).toBe('discord:acc1');
    expect(rateKey('2a06:98c0:3600::103', {}, () => 'acc2')).toBe('discord:acc2');
    expect(rateKey('1.2.3.4', { 'cf-worker': 'discordsays.com' }, () => null)).toBe(DISCORD_SHARED);
  });
  it('players not signed in yet share a bigger allowance, so 21 Discord sign-ins in 10 minutes all go through', () => {
    const l = new PerKeyLimit(20, 600_000, () => 0);
    for (let i = 0; i < 20 * SHARED_FACTOR; i++) expect(l.take(DISCORD_SHARED)).toBe(true);
    expect(l.take(DISCORD_SHARED)).toBe(false);
    for (let i = 0; i < 20; i++) l.take('5.6.7.8');
    expect(l.take('5.6.7.8')).toBe(false); // everyone else: unchanged
  });
});
