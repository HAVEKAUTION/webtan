import { describe, expect, it } from 'vitest';
import { isHomeNetwork } from './where';

describe('the LAN table is offered only on home networks', () => {
  it('home addresses', () => {
    for (const h of [
      'localhost',
      '127.0.0.1',
      '192.168.1.20',
      '10.0.0.5',
      '172.20.1.1',
      '100.101.1.1',
      'box.ts.net',
      'pc.local',
      '[::1]',
    ])
      expect(isHomeNetwork(h), h).toBe(true);
  });
  it('public addresses', () => {
    for (const h of [
      'webtan.example.com',
      '8.8.8.8',
      '172.32.0.1',
      '100.128.0.1',
      '192.169.0.1',
      'localhost.com',
    ])
      expect(isHomeNetwork(h), h).toBe(false);
  });
});
