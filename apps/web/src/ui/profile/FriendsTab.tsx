/** Profile > Friends: your code, add by code, requests, who is online and where, block list (account/friends.ts). */
import { useState, useSyncExternalStore } from 'react';
import { account } from '../../account/account';
import { friends, type Friend } from '../../account/friends';
import { PlayerCard } from './PlayerCard';
import { EmptyPanel } from './EmptyPanel';
import { ChatIcon } from '../icons';

export function FriendsTab({
  onJoin,
  onAccount,
}: {
  onJoin: (table: string) => void;
  onAccount: () => void;
}) {
  const state = useSyncExternalStore(account.subscribe, () => account.state);
  const list = useSyncExternalStore(friends.subscribe, () => friends.state);
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (state.status !== 'in')
    return (
      <EmptyPanel
        title="Friends"
        art={<ChatIcon size={64} />}
        lead="Play with people you know"
        text="Friends need an account, so they can find you on any device. It takes a few seconds and needs no email."
        action={
          <button className="primary" onClick={onAccount}>
            Make an account or sign in
          </button>
        }
      />
    );

  const run = (p: Promise<string | null>) =>
    p.then(
      (m) => setNote(m),
      (e: unknown) => setNote(e instanceof Error ? e.message : 'That did not work.'),
    );
  const mine = state.account.friendCode;

  return (
    <div className="pf-friends">
      <section className="pf-panel">
        <h2>Your friend code</h2>
        <div className="fr-code">
          <code>{mine}</code>
          <button
            onClick={() =>
              void navigator.clipboard?.writeText(mine).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })
            }
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="hint">Give this to a friend. They add it below on their side, and you accept.</p>
        <form
          className="fr-add"
          onSubmit={(e) => {
            e.preventDefault();
            const c = code.trim();
            if (c) void run(friends.act('add', c)).then(() => setCode(''));
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="A friend's code"
            aria-label="A friend's code"
            spellCheck={false}
            autoCapitalize="characters"
          />
          <button type="submit" disabled={!code.trim()}>
            Add friend
          </button>
        </form>
        {note && <p className="fr-note">{note}</p>}
        {friends.error && <p className="fr-note">{friends.error}</p>}
      </section>

      {list.incoming.length > 0 && (
        <section className="pf-panel">
          <h2>Wants to be friends</h2>
          <ul className="fr-list">
            {list.incoming.map((p) => (
              <li key={p.friendCode}>
                <span className="fr-name">{p.name}</span>
                <button className="primary" onClick={() => void run(friends.act('accept', p.friendCode))}>
                  Accept
                </button>
                <button onClick={() => void run(friends.act('remove', p.friendCode))}>Decline</button>
                <button className="danger" onClick={() => void run(friends.act('block', p.friendCode))}>
                  Block
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="pf-panel">
        <h2>
          Friends{' '}
          {list.friends.length > 0 && <small>({list.friends.filter((f) => f.online).length} online)</small>}
        </h2>
        {list.friends.length === 0 ? (
          <p className="hint">No friends yet. Share your code, or add theirs above.</p>
        ) : (
          <ul className="fr-list">
            {list.friends.map((f) => (
              <FriendRow key={f.friendCode} f={f} onJoin={onJoin} run={run} />
            ))}
          </ul>
        )}
      </section>

      {list.outgoing.length > 0 && (
        <section className="pf-panel">
          <h2>Waiting for them to accept</h2>
          <ul className="fr-list">
            {list.outgoing.map((p) => (
              <li key={p.friendCode}>
                <span className="fr-name">{p.name}</span>
                <button onClick={() => void run(friends.act('remove', p.friendCode))}>Cancel</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {list.blocked.length > 0 && (
        <section className="pf-panel">
          <h2>Blocked</h2>
          <p className="hint">They can't add you, invite you, or see whether you're online.</p>
          <ul className="fr-list">
            {list.blocked.map((p) => (
              <li key={p.friendCode}>
                <span className="fr-name">{p.name}</span>
                <button onClick={() => void run(friends.act('unblock', p.friendCode))}>Unblock</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function FriendRow({
  f,
  onJoin,
  run,
}: {
  f: Friend;
  onJoin: (table: string) => void;
  run: (p: Promise<string | null>) => Promise<void>;
}) {
  const [more, setMore] = useState(false);
  const [card, setCard] = useState(false);
  return (
    <li className={f.online ? 'online' : ''}>
      <span className="fr-dot" aria-hidden />
      <button className="fr-name link-btn" title="See their player card" onClick={() => setCard(true)}>
        {f.name}
      </button>
      {card && <PlayerCard code={f.friendCode} onClose={() => setCard(false)} />}
      <span className="fr-where">{f.table ? `At table ${f.table}` : f.online ? 'Online' : 'Offline'}</span>
      {f.table && (
        <button className="primary" onClick={() => onJoin(f.table!)}>
          Join
        </button>
      )}
      {more ? (
        <>
          <button onClick={() => void run(friends.act('remove', f.friendCode))}>Remove</button>
          <button className="danger" onClick={() => void run(friends.act('block', f.friendCode))}>
            Block
          </button>
        </>
      ) : (
        <button aria-label={`More for ${f.name}`} onClick={() => setMore(true)}>
          ...
        </button>
      )}
    </li>
  );
}
