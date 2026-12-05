import { describe, expect, it } from 'vitest';
import { DISCORD_SHARED, PerKeyLimit, SHARED_FACTOR, rateKey } from './rateLimit';

describe('players behind Discord share its addresses (D249)', () => {
  const proxy = '2a06:98c0:3600::103';
  it('a signed-in Discord player is counted on their own, not with everyone in Discord', () => {
    expect(rateKey('1.2.3.4', {}, () => 'acc1')).toBe('1.2.3.4');
    expect(rateKey(proxy, {}, () => 'acc2')).toBe('discord:acc2');
    expect(rateKey(proxy, { 'cf-worker': '1234.discordsays.com' }, () => null)).toBe(DISCORD_SHARED);
  });
  it('security check (D263): pretending to be Discord does not reach the shared allowance', () => {
    // a home computer naming Discord's site in its headers is still counted by its own address
    const forged = {
      origin: 'https://1234.discordsays.com',
      referer: 'https://1234.discordsays.com/',
      'cf-worker': 'discordsays.com',
    };
    expect(rateKey('1.2.3.4', forged, () => null)).toBe('1.2.3.4');
    // someone else's Cloudflare Worker: same addresses, but Cloudflare names their own site
    expect(
      rateKey(proxy, { 'cf-worker': 'attacker.example', origin: 'https://1.discordsays.com' }, () => null),
    ).toBe(proxy);
    expect(rateKey(proxy, { 'cf-worker': 'evil-discordsays.com' }, () => null)).toBe(proxy);
  });
  it('players not signed in yet share a bigger allowance, so 21 Discord sign-ins in 10 minutes all go through', () => {
    const l = new PerKeyLimit(20, 600_000, () => 0);
    for (let i = 0; i < 20 * SHARED_FACTOR; i++) expect(l.take(DISCORD_SHARED)).toBe(true);
    expect(l.take(DISCORD_SHARED)).toBe(false);
    for (let i = 0; i < 20; i++) l.take('5.6.7.8');
    expect(l.take('5.6.7.8')).toBe(false); // everyone else: unchanged
  });
});

describe('guessing table codes (security check D263)', () => {
  it('full() tells without counting', () => {
    const l = new PerKeyLimit(2, 1000, () => 0);
    expect(l.full('a')).toBe(false);
    l.take('a');
    l.take('a');
    expect(l.full('a')).toBe(true);
    expect(l.full('b')).toBe(false);
  });
});
