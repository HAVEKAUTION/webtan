import { mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clientIp, fileHeaders, pruneLogs, readConfig } from './hosting';

describe('hosting on the internet (docs/RELEASE_PLAN.md)', () => {
  it('defaults are the living-room server; PUBLIC keeps logs two weeks', () => {
    expect(readConfig({})).toEqual({
      public: false,
      trustProxy: false,
      logDir: null,
      logKeepDays: 0,
      dataDir: null,
      publicOrigin: null,
    });
    expect(readConfig({ PUBLIC_ORIGIN: 'https://x.dev/' }).publicOrigin).toBe('https://x.dev');
    expect(readConfig({ PUBLIC: '1' }).logKeepDays).toBe(14);
    expect(readConfig({ PUBLIC: 'true', LOG_KEEP_DAYS: '3', LOG_DIR: '/data' })).toMatchObject({
      public: true,
      logKeepDays: 3,
      logDir: '/data',
    });
  });

  it('the forwarded address counts only behind a trusted proxy, and only its last entry', () => {
    expect(clientIp('10.0.0.1', '1.2.3.4', false)).toBe('10.0.0.1');
    expect(clientIp('10.0.0.1', 'spoofed, 1.2.3.4', true)).toBe('1.2.3.4');
    expect(clientIp('10.0.0.1', undefined, true)).toBe('10.0.0.1');
    expect(clientIp(undefined, undefined, false)).toBe('unknown');
  });

  it('hashed assets cache forever; the page is rechecked so updates arrive', () => {
    expect(fileHeaders('/assets/index-abc.js', 'x')['cache-control']).toContain('immutable');
    expect(fileHeaders('/', 'x')['cache-control']).toBe('no-cache');
    expect(fileHeaders('/', 'x')['x-content-type-options']).toBe('nosniff');
  });

  it('old game logs are pruned, new ones kept', () => {
    const dir = mkdtempSync(join(tmpdir(), 'webtan-logs-'));
    writeFileSync(join(dir, 'old.json'), '{}');
    writeFileSync(join(dir, 'new.json'), '{}');
    writeFileSync(join(dir, 'notes.txt'), 'x');
    const old = (Date.now() - 20 * 86_400_000) / 1000;
    utimesSync(join(dir, 'old.json'), old, old);
    utimesSync(join(dir, 'notes.txt'), old, old);
    expect(pruneLogs(dir, 14)).toBe(1);
    expect(readdirSync(dir).sort()).toEqual(['new.json', 'notes.txt']);
    expect(pruneLogs(dir, 0)).toBe(0);
    expect(pruneLogs(join(dir, 'missing'), 14)).toBe(0);
  });
});
