import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { blankDraft } from '@webtan/engine';
import { PUBLISH_GAP_MS } from '@webtan/protocol';
import type { Account } from '../accounts/store';
import { CommunityMaps } from './community';

const acct = (id: string): Account => ({
  id,
  name: id.toUpperCase(),
  friendCode: `FC${id}`,
  created: 0,
  profile: {},
});
const IDS = ['ann', 'ben', 'cat', 'dan', 'eve'];

function maps(now = { t: 1_000_000 }) {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT, friend_code TEXT)');
  for (const id of IDS)
    db.prepare('INSERT INTO accounts VALUES (?, ?, ?)').run(id, id.toUpperCase(), `FC${id}`);
  return { m: new CommunityMaps(db, () => now.t), now };
}

const island = (shift = 0) => {
  const d = blankDraft('x');
  d.tiles = d.tiles.map((t) => ({ ...t, q: t.q + shift }));
  return d;
};

describe("players' maps (D222)", () => {
  it('publishing needs level 3; then one map at a time, one a day', () => {
    const { m, now } = maps();
    const ann = acct('ann');
    expect(m.publish(ann, 2, 'Low Isle', island())).toMatchObject({ error: /level 3/ });
    expect(m.publish(ann, 3, 'First Isle', island())).toHaveProperty('id');
    now.t += PUBLISH_GAP_MS + 1;
    expect(m.publish(ann, 3, 'Second Isle', island(1))).toMatchObject({ error: /the most for your level/ });
    expect(m.publish(ann, 8, 'Second Isle', island(1))).toHaveProperty('id');
    expect(m.publish(ann, 8, 'Third Isle', island(2))).toMatchObject({ error: /a day/ });
  });

  it('names are checked, broken drafts and exact copies refused', () => {
    const { m, now } = maps();
    expect(m.publish(acct('ann'), 5, 'ab', island())).toMatchObject({ error: /3 to 30/ });
    expect(m.publish(acct('ann'), 5, 'Tiny', { name: 'x', tiles: [] })).toMatchObject({
      error: /at least 10/,
    });
    expect(
      m.publish(acct('ann'), 5, 'Odd', { name: 'x', tiles: [{ q: 0, r: 0, terrain: 'lava' }] }),
    ).toMatchObject({
      error: /not a workshop island/,
    });
    expect(m.publish(acct('ann'), 5, 'Good Isle', island())).toHaveProperty('id');
    now.t += PUBLISH_GAP_MS + 1;
    expect(m.publish(acct('ben'), 5, 'Copy Isle', island())).toMatchObject({ error: /already on the shelf/ });
  });

  it('likes rank the shelf; three reports hide a map; authors take their maps down', () => {
    const { m } = maps();
    const a = m.publish(acct('ann'), 5, 'Ann Isle', island()) as { id: number };
    const b = m.publish(acct('ben'), 5, 'Ben Isle', island(1)) as { id: number };
    m.like(acct('cat'), b.id, true);
    m.like(acct('dan'), b.id, true);
    m.like(acct('dan'), b.id, true);
    expect(m.list(acct('dan'), 'top').map((x) => [x.name, x.likes, x.liked])).toEqual([
      ['Ben Isle', 2, true],
      ['Ann Isle', 0, false],
    ]);
    expect(m.report(acct('ann'), a.id)).toBe(false); // not your own
    for (const id of ['cat', 'dan']) m.report(acct(id), a.id);
    expect(m.list(null, 'top')).toHaveLength(2);
    m.report(acct('eve'), a.id);
    expect(m.list(null, 'top').map((x) => x.name)).toEqual(['Ben Isle']);
    expect(m.remove(acct('cat'), b.id, false)).toBe(false);
    expect(m.remove(acct('ben'), b.id, false)).toBe(true);
    expect(m.list(null, 'new')).toEqual([]);
  });
});
