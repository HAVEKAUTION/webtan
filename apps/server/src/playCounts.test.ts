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

describe('coming back (D273)', () => {
  it('files coming-back events under the first day sent, and only a sensible one', () => {
    const t = Date.parse('2026-12-20T10:00:00Z');
    const c = new PlayCounts(new DatabaseSync(':memory:'), () => t);
    c.add('back7', 'phone', '2026-12-06');
    c.add('back1', 'phone', 'not a day'); // not a date: today
    c.add('back1', 'phone', '2026-02-30'); // no such date: today
    c.add('back1', 'phone', '2027-01-05'); // the future: today
    c.add('newPlayer', 'phone', '2026-12-21'); // tomorrow somewhere in the world: allowed
    c.add('session', 'phone', '2026-12-06'); // ordinary events ignore a day sent along
    const rows = c.summary(30).map((r) => `${r.day} ${r.event} ${r.n}`);
    expect(rows).toEqual([
      '2026-12-21 newPlayer 1',
      '2026-12-20 back1 3',
      '2026-12-20 session 1',
      '2026-12-06 back7 1',
    ]);
  });
});
