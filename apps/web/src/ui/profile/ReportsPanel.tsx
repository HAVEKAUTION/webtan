/**
 * The owner's report inbox (D163), in Profile > Account for accounts listed in OWNER_FRIEND_CODES on the server.
 * Each open report: who, why, by whom, and how many open reports that player has. Acting on a player closes all
 * of them.
 */
import { useEffect, useState } from 'react';
import { call } from '../../account/account';

interface Report {
  id: string;
  created: number;
  reason: string;
  note: string;
  reporter: { name: string; friendCode: string };
  target: { name: string; friendCode: string; rankedBanned: boolean; reports: number };
}

const REASON: Record<string, string> = {
  name: 'Offensive name',
  cheating: 'Cheating or teaming up',
  abuse: 'Abuse or harassment',
  other: 'Something else',
};

export function ReportsPanel() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    call<{ reports: Report[] }>('/api/admin/reports').then(
      (r) => live && setReports(r.reports),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load reports.'),
    );
    return () => {
      live = false;
    };
  }, []);
  const act = (id: string, action: string) => {
    setBusy(true);
    call<{ reports: Report[] }>(`/api/admin/reports/${id}`, { action })
      .then(
        (r) => setReports(r.reports),
        (e: unknown) => setError(e instanceof Error ? e.message : 'Failed.'),
      )
      .finally(() => setBusy(false));
  };
  return (
    <section className="pf-panel reports-panel">
      <h2>Player reports</h2>
      {error && <p className="error">{error}</p>}
      {!error && !reports && <p className="hint">Loading…</p>}
      {reports?.length === 0 && <p className="hint">No open reports.</p>}
      <ul className="report-list">
        {reports?.map((r) => (
          <li key={r.id}>
            <div>
              <b>{r.target.name}</b> <code>{r.target.friendCode}</code>
              {r.target.reports > 1 && <span className="badge">{r.target.reports} reports</span>}
              {r.target.rankedBanned && <span className="badge">banned from ranked</span>}
            </div>
            <div>
              {REASON[r.reason] ?? r.reason}, reported by {r.reporter.name} on{' '}
              {new Date(r.created).toLocaleDateString()}
            </div>
            {r.note && <blockquote>{r.note}</blockquote>}
            <div className="pf-row">
              <button disabled={busy} onClick={() => act(r.id, 'dismiss')}>
                Dismiss
              </button>
              <button disabled={busy} onClick={() => act(r.id, 'resetName')}>
                Reset name
              </button>
              {r.target.rankedBanned ? (
                <button disabled={busy} onClick={() => act(r.id, 'rankedUnban')}>
                  Lift ranked ban
                </button>
              ) : (
                <button disabled={busy} onClick={() => act(r.id, 'rankedBan')}>
                  Ban from ranked
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
