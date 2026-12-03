import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { PlayCounts, clientKind } from './playCounts';

describe('anonymous play counts (owner 2026-12-05)', () => {
  it('keeps only totals per day, event and kind of client', () => {
    let t = Date.parse('2026-12-05T10:00:00Z');
    const db = new DatabaseSync(':memory:');
    const c = new PlayCounts(db, () => t);
    c.add('session', 'phone');
    c.add('session', 'phone');
    c.add('gameStart', 'discord');
    t += 86_400_000;
    c.add('session', 'computer');
    expect(c.summary()).toEqual([
      { day: '2026-12-06', event: 'session', client: 'computer', n: 1 },
      { day: '2026-12-05', event: 'gameStart', client: 'discord', n: 1 },
      { day: '2026-12-05', event: 'session', client: 'phone', n: 2 },
    ]);
    const cols = (db.prepare('PRAGMA table_info(play_counts)').all() as { name: string }[]).map(
      (r) => r.name,
    );
    expect(cols).toEqual(['day', 'event', 'client', 'n']); // nothing that could identify anyone
  });

  it('tells Discord, phones and computers apart and nothing more', () => {
    expect(clientKind('Mozilla/5.0 (iPhone) AppleWebKit Safari/605 Mobile')).toBe('phone');
    expect(clientKind('Mozilla/5.0 Discord/1.0 Chrome/120')).toBe('discord');
    expect(clientKind('Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537')).toBe('computer');
  });
});
