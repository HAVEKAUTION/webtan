/**
 * The owner's gift desk (docs/BETA.md section 5, D185, D265), under the report inbox in Profile > Account. Only
 * owners see it, and the server checks again on every request (OWNER_FRIEND_CODES / OWNER_DISCORD_IDS).
 * - Give a reward or any single item (emote, calling card, emblem, title, board theme) to a friend code.
 * - Move everything an old account earned onto a new one (a player whose Discord sign-in made a fresh account).
 * - See who holds what, and take a gift back.
 * Bug Hunter is also given automatically when a signed-in player's bug report is marked fixed.
 */
import { EMOTES } from '@webtan/protocol';
import { useEffect, useState } from 'react';
import { call } from '../../account/account';
import { ALL_TITLES, CARDS, EMBLEMS, THEMES } from '../../progress/cosmetics';
import { Select } from '../Select';

interface Grant {
  name: string;
  friendCode: string;
  grant: string;
  granted: number;
  reason: string;
}

type Kind = 'reward' | 'emote' | 'card' | 'emblem' | 'title' | 'theme';

/** What can be given, as [grant id, name] per kind. */
const CHOICES: Record<Kind, { label: string; items: [string, string][] }> = {
  reward: {
    label: 'Tester reward',
    items: [
      ['founder', 'Founding Tester'],
      ['bugHunter', 'Bug Hunter'],
    ],
  },
  emote: { label: 'Emote', items: EMOTES.map((e) => [`gift:emote:${e.id}`, e.label]) },
  card: { label: 'Calling card', items: Object.entries(CARDS).map(([id, n]) => [`gift:card:${id}`, n]) },
  emblem: { label: 'Emblem', items: Object.entries(EMBLEMS).map(([id, n]) => [`gift:emblem:${id}`, n]) },
  title: { label: 'Title', items: ALL_TITLES.map((t) => [`gift:title:${t}`, t]) },
  theme: {
    label: 'Board theme',
    items: Object.entries(THEMES).map(([id, t]) => [`gift:theme:${id}`, t.name]),
  },
};

const NAMES = new Map<string, string>(
  Object.values(CHOICES).flatMap((c) =>
    c.items.map(([id, n]): [string, string] => [id, c.label === 'Tester reward' ? n : `${c.label}: ${n}`]),
  ),
);

const toCode = (v: string) => v.toUpperCase().replace(/\s/g, '');

export function GrantsPanel() {
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [code, setCode] = useState('');
  const [kind, setKind] = useState<Kind>('reward');
  const [which, setWhich] = useState('founder');
  const [oldCode, setOldCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = (body: unknown, ok?: string) => {
    setBusy(true);
    setError(null);
    setDone(null);
    call<{ grants: Grant[] }>('/api/admin/grants', body)
      .then(
        (r) => {
          setGrants(r.grants);
          if (ok) setDone(ok);
        },
        (e: unknown) => setError(e instanceof Error ? e.message : 'Failed.'),
      )
      .finally(() => setBusy(false));
  };
  useEffect(() => {
    let live = true;
    call<{ grants: Grant[] }>('/api/admin/grants').then(
      (r) => live && setGrants(r.grants),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load rewards.'),
    );
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className="pf-panel grants-panel">
      <h2>Gifts</h2>
      <p className="hint">
        Only you can see this. Give a reward or any single item to a player by their friend code (Profile
        shows it under their name).
      </p>
      <form
        className="pf-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (code) send({ friendCode: code, grant: which }, `Given: ${NAMES.get(which) ?? which}.`);
        }}
      >
        <input
          aria-label="Friend code"
          placeholder="Friend code"
          value={code}
          maxLength={12}
          onChange={(e) => setCode(toCode(e.target.value))}
        />
        <Select
          aria-label="Kind of gift"
          value={kind}
          onChange={(e) => {
            const k = e.target.value as Kind;
            setKind(k);
            setWhich(CHOICES[k].items[0]![0]);
          }}
        >
          {(Object.keys(CHOICES) as Kind[]).map((k) => (
            <option key={k} value={k}>
              {CHOICES[k].label}
            </option>
          ))}
        </Select>
        <Select aria-label="Gift" value={which} onChange={(e) => setWhich(e.target.value)}>
          {CHOICES[kind].items.map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </Select>
        <button className="primary" disabled={busy || !code}>
          Give
        </button>
      </form>

      <h3>Move an old account</h3>
      <p className="hint">
        For a player whose Discord sign-in made a new account: everything the old account earned (rewards,
        gifts, levels and achievements from online games) moves to the new one. The old account is left empty.
      </p>
      <form
        className="pf-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!sure) return setSure(true);
          setSure(false);
          send({ friendCode: newCode, moveFrom: oldCode }, `Moved ${oldCode} to ${newCode}.`);
        }}
      >
        <input
          aria-label="Old friend code"
          placeholder="Old friend code"
          value={oldCode}
          maxLength={12}
          onChange={(e) => (setOldCode(toCode(e.target.value)), setSure(false))}
        />
        <input
          aria-label="New friend code"
          placeholder="New friend code"
          value={newCode}
          maxLength={12}
          onChange={(e) => (setNewCode(toCode(e.target.value)), setSure(false))}
        />
        <button className={sure ? 'danger' : 'primary'} disabled={busy || !oldCode || !newCode}>
          {sure ? 'Sure? Move it' : 'Move'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {done && <p className="hint">{done}</p>}
      <h3>Who has what</h3>
      {grants?.length === 0 && <p className="hint">Nobody has a gift yet.</p>}
      <ul className="report-list">
        {grants?.map((g) => (
          <li key={`${g.friendCode}-${g.grant}`}>
            <div>
              <b>{g.name}</b> <code>{g.friendCode}</code>{' '}
              <span className="badge">{NAMES.get(g.grant) ?? g.grant}</span>
            </div>
            <div className="hint">
              {new Date(g.granted).toLocaleDateString()}
              {g.reason ? `, ${g.reason}` : ''}
            </div>
            <div className="pf-row">
              <button
                disabled={busy}
                onClick={() => send({ friendCode: g.friendCode, grant: g.grant, on: false })}
              >
                Take back
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
