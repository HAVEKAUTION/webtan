/**
 * The owner's tester rewards (docs/BETA.md section 5, D185), under the report inbox in Profile > Account. Give
 * Founding Tester (or Bug Hunter by hand) to a friend code, see who holds what, take one back. Bug Hunter is also
 * given automatically when a signed-in player's bug report is marked fixed.
 */
import { useEffect, useState } from 'react';
import { call } from '../../account/account';
import { Select } from '../Select';

interface Grant {
  name: string;
  friendCode: string;
  grant: string;
  granted: number;
  reason: string;
}

const NAMES: Record<string, string> = { founder: 'Founding Tester', bugHunter: 'Bug Hunter' };

export function GrantsPanel() {
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [code, setCode] = useState('');
  const [which, setWhich] = useState('founder');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = (body?: unknown) => {
    setBusy(true);
    setError(null);
    call<{ grants: Grant[] }>('/api/admin/grants', body)
      .then(
        (r) => setGrants(r.grants),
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
      <h2>Tester rewards</h2>
      <p className="hint">
        Give a reward by friend code. Bug Hunter is also given automatically when a signed-in player's bug
        report is marked fixed.
      </p>
      <form
        className="pf-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) send({ friendCode: code.trim(), grant: which });
        }}
      >
        <input
          aria-label="Friend code"
          placeholder="Friend code"
          value={code}
          maxLength={12}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <Select aria-label="Reward" value={which} onChange={(e) => setWhich(e.target.value)}>
          {Object.entries(NAMES).map(([id, n]) => (
            <option key={id} value={id}>
              {n}
            </option>
          ))}
        </Select>
        <button className="primary" disabled={busy || !code.trim()}>
          Give
        </button>
      </form>
      {error && <p className="error">{error}</p>}
      {grants?.length === 0 && <p className="hint">Nobody has one yet.</p>}
      <ul className="report-list">
        {grants?.map((g) => (
          <li key={`${g.friendCode}-${g.grant}`}>
            <div>
              <b>{g.name}</b> <code>{g.friendCode}</code>{' '}
              <span className="badge">{NAMES[g.grant] ?? g.grant}</span>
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
