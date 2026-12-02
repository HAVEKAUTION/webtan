/**
 * The owner's report inbox (D163), in Profile > Account for accounts listed in OWNER_FRIEND_CODES on the server.
 * Each open report: who, why, by whom, and how many open reports that player has. Acting on a player closes all
 * of them. Below: pairs of ranked players who keep handing each other cards (D170), to clear or ban.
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

interface Flag {
  a: { id: string; name: string; friendCode: string };
  b: { id: string; name: string; friendCode: string };
  games: number;
  cards: number;
}
interface Inbox {
  reports: Report[];
  flags?: Flag[];
}

const REASON: Record<string, string> = {
  name: 'Offensive name',
  cheating: 'Cheating or teaming up',
  abuse: 'Abuse or harassment',
  other: 'Something else',
};

export function ReportsPanel() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [flags, setFlags] = useState<Flag[]>([]);
  const got = (r: Inbox) => {
    setReports(r.reports);
    setFlags(r.flags ?? []);
  };
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    call<Inbox>('/api/admin/reports').then(
      (r) => live && got(r),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load reports.'),
    );
    return () => {
      live = false;
    };
  }, []);
  const act = (id: string, action: string) => {
    setBusy(true);
    call<Inbox>(`/api/admin/reports/${id}`, { action })
      .then(
        (r) => got(r),
        (e: unknown) => setError(e instanceof Error ? e.message : 'Failed.'),
      )
      .finally(() => setBusy(false));
  };
  const actFlag = (f: Flag, action: 'clear' | 'banBoth') => {
    setBusy(true);
    call<Inbox>('/api/admin/flags', { a: f.a.id, b: f.b.id, action })
      .then(got, (e: unknown) => setError(e instanceof Error ? e.message : 'Failed.'))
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
      {flags.length > 0 && (
        <>
          <h3>Possible teaming up in ranked</h3>
          <p className="hint">
            These pairs gave each other far more cards than they got back in several ranked games. Could be
            friends feeding each other, or just generous trading: look before you act.
          </p>
          <ul className="report-list">
            {flags.map((f) => (
              <li key={`${f.a.id}-${f.b.id}`}>
                <div>
                  <b>{f.a.name}</b> <code>{f.a.friendCode}</code> and <b>{f.b.name}</b>{' '}
                  <code>{f.b.friendCode}</code>
                </div>
                <div>
                  Lopsided trades in {f.games} ranked games ({f.cards} cards given away in total)
                </div>
                <div className="pf-row">
                  <button disabled={busy} onClick={() => actFlag(f, 'clear')}>
                    Looks fine
                  </button>
                  <button disabled={busy} onClick={() => actFlag(f, 'banBoth')}>
                    Ban both from ranked
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
