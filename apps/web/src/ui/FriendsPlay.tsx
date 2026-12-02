/**
 * Multiplayer > Friends (owner 2026-12-04): your friends, and invites shown on the row of the friend who sent them
 * ("so you can see exactly who is inviting you"), with Join right there. Managing friends (codes, requests, blocks)
 * stays in the Profile.
 */
import { useSyncExternalStore } from 'react';
import { account } from '../account/account';
import { friends, type Friend, type Invite } from '../account/friends';
import { openProfileTab } from './profile/ProfileScreen';

interface Row {
  name: string;
  code: string;
  online: boolean;
  table: string | null;
  invite: Invite | null;
}

/** Invited first, then at a table, then online, then the rest; names alphabetical within each. */
export function friendRows(list: Friend[], invites: Invite[]): Row[] {
  const rows: Row[] = list.map((f) => ({
    name: f.name,
    code: f.friendCode,
    online: f.online,
    table: f.table,
    invite: invites.find((i) => i.fromCode === f.friendCode) ?? null,
  }));
  for (const i of invites)
    if (!rows.some((r) => r.code === i.fromCode))
      rows.push({ name: i.from, code: i.fromCode, online: true, table: i.table, invite: i });
  const rank = (r: Row) => (r.invite ? 0 : r.table ? 1 : r.online ? 2 : 3);
  return rows.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** The newest invite, for the alert on the main menu. */
export function useNewestInvite(): Invite | null {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  if (!signedIn || !list.invites.length) return null;
  return [...list.invites].sort((a, b) => b.at - a.at)[0]!;
}

export function FriendsPlay({
  onJoin,
  onProfile,
}: {
  onJoin: (table: string) => void;
  onProfile: () => void;
}) {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  const manage = (tab: 'friends' | 'account') => () => {
    openProfileTab(tab);
    onProfile();
  };
  if (!signedIn)
    return (
      <>
        <p className="hint">Sign in to add friends, see who is online and get their invites.</p>
        <button className="primary" onClick={manage('account')}>
          Sign in
        </button>
      </>
    );
  const rows = friendRows(list.friends, list.invites);
  return (
    <>
      {rows.length === 0 ? (
        <p className="hint">No friends yet. Share your friend code, or add theirs.</p>
      ) : (
        <ul className="mp-friends">
          {rows.map((r) => (
            <li key={r.code} className={`${r.online ? 'online' : ''} ${r.invite ? 'invited' : ''}`}>
              <span className="fr-dot" aria-hidden />
              <span className="mp-friend-text">
                <b>{r.name}</b>
                <small>
                  {r.invite
                    ? 'Invited you to their table'
                    : r.table
                      ? `At table ${r.table}`
                      : r.online
                        ? 'Online'
                        : 'Offline'}
                </small>
              </span>
              {(r.invite || r.table) && (
                <button
                  className="primary"
                  onClick={() => {
                    if (r.invite) void friends.act('dismiss', r.code);
                    onJoin(r.invite?.table ?? r.table!);
                  }}
                >
                  Join
                </button>
              )}
              {r.invite && (
                <button
                  className="mp-not-now"
                  onClick={() => void friends.act('dismiss', r.code)}
                  aria-label={`Not now, ${r.name}`}
                >
                  Not now
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <button onClick={manage('friends')}>Add or manage friends</button>
    </>
  );
}
