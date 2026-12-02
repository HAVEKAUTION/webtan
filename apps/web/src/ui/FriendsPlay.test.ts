import { describe, expect, it } from 'vitest';
import { friendRows } from './FriendsPlay';

const f = (name: string, online = false, table: string | null = null) => ({
  name,
  friendCode: name.toUpperCase(),
  online,
  table,
});

describe('Multiplayer friends list (owner 2026-12-04: invites come from the friend)', () => {
  it('puts the friend who invited you first, with the invite on their row', () => {
    const rows = friendRows(
      [f('ann', true), f('ben'), f('cat', true, 'ABCDE')],
      [{ from: 'ben', fromCode: 'BEN', table: 'QWERT', at: 1 }],
    );
    expect(rows.map((r) => r.name)).toEqual(['ben', 'cat', 'ann']);
    expect(rows[0]!.invite?.table).toBe('QWERT');
  });
  it('shows an invite even from someone not (yet) in the list', () => {
    const rows = friendRows([], [{ from: 'dee', fromCode: 'DEE', table: 'ZZZZZ', at: 1 }]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.invite).not.toBeNull();
  });
});
