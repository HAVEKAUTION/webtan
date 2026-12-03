/**
 * Invites you can't miss (owner 2026-12-05: "hard to find the invite currently, it isn't very user friendly"):
 * a card that pops up on the main screen when a friend invites you, with Join and Not now right on it, and the same
 * invites at the top of every Multiplayer tab. A soft chime plays when a new one arrives.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { account } from '../account/account';
import { friends, type Invite } from '../account/friends';
import { sound } from '../audio/sound';

/** Every invite waiting for you, newest first (none unless signed in). */
export function useInvites(): Invite[] {
  const signedIn = useSyncExternalStore(account.subscribe, () => account.state.status === 'in');
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  if (!signedIn || !list.invites.length) return [];
  return [...list.invites].sort((a, b) => b.at - a.at);
}

const heard = new Set<string>();
const keyOf = (i: Invite) => `${i.fromCode}:${i.table}:${i.at}`;

/** Chime once for each invite that is new since the page opened (not for ones already waiting at load). */
function useChime(invites: Invite[]) {
  useEffect(() => {
    let fresh = false;
    for (const i of invites) {
      const k = keyOf(i);
      if (heard.has(k)) continue;
      heard.add(k);
      if (Date.now() - i.at < 60_000) fresh = true;
    }
    if (fresh) sound.play('chime');
  }, [invites]);
}

/** One invite with its buttons: a row in a list, or the pop-up card. */
export function InviteRow({ invite, onJoin }: { invite: Invite; onJoin: (table: string) => void }) {
  return (
    <div className="invite-row">
      <span className="invite-text">
        <b>{invite.from}</b>
        <small>invited you to their table</small>
      </span>
      <button
        className="primary"
        onClick={() => {
          void friends.act('dismiss', invite.fromCode);
          onJoin(invite.table);
        }}
      >
        Join
      </button>
      <button
        className="invite-not-now"
        onClick={() => void friends.act('dismiss', invite.fromCode)}
        aria-label={`Not now, ${invite.from}`}
      >
        Not now
      </button>
    </div>
  );
}

/** The pop-up on the main screen. `onMore` opens Multiplayer, Friends, when several are waiting. */
export function InvitePopup({ onJoin, onMore }: { onJoin: (table: string) => void; onMore: () => void }) {
  const invites = useInvites();
  useChime(invites);
  const top = invites[0];
  if (!top) return null;
  return (
    <aside className="invite-popup" role="alertdialog" aria-label="Table invite" key={keyOf(top)}>
      <p className="invite-title">Table invite</p>
      <InviteRow invite={top} onJoin={onJoin} />
      {invites.length > 1 && (
        <button className="invite-more" onClick={onMore}>
          {invites.length - 1} more {invites.length === 2 ? 'invite' : 'invites'} ›
        </button>
      )}
    </aside>
  );
}

/** At the top of every Multiplayer tab, so an invite is never one tab away. */
export function InviteList({ onJoin }: { onJoin: (table: string) => void }) {
  const invites = useInvites();
  if (!invites.length) return null;
  return (
    <div className="invite-list" aria-label="Invites">
      {invites.map((i) => (
        <InviteRow key={keyOf(i)} invite={i} onJoin={onJoin} />
      ))}
    </div>
  );
}
