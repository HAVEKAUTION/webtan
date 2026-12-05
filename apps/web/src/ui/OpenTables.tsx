/**
 * Multiplayer > Open tables (D171): tables waiting for players whose host made them public. Refreshes every few
 * seconds while shown; Join takes you to that table's lobby, like typing its code.
 */
import { ReliabilityDot } from './profile/PlayerCard';
import { useEffect, useState } from 'react';
import type { OpenTable } from '@webtan/protocol';
import { apiBase } from '../discord/discord';

export function OpenTables({ onJoin }: { onJoin: (code: string) => void }) {
  const [tables, setTables] = useState<OpenTable[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () =>
      fetch(`${apiBase()}/api/tables`)
        .then((r) => (r.ok ? (r.json() as Promise<{ tables: OpenTable[] }>) : { tables: [] }))
        .then((r) => live && setTables(r.tables))
        .catch(() => live && setTables([]));
    void load();
    // every 6 s while shown, never while the page is hidden (D269: free hosting allowance)
    const t = setInterval(() => !document.hidden && load(), 6000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);
  return (
    <div className="open-tables">
      <h4>Open tables</h4>
      {!tables && <p className="hint">Looking…</p>}
      {tables?.length === 0 && (
        <p className="hint">No public tables right now. Create one and tick Public table in its lobby.</p>
      )}
      <ul>
        {tables?.map((t) => (
          <li key={t.code}>
            <span>
              <b>{t.host}</b>
              <ReliabilityDot r={t.hostReliability} />
              &rsquo;s table
              <small>
                {t.playerCount} players · {t.open} seat{t.open === 1 ? '' : 's'} free
              </small>
              <RuleBadges badges={t.badges ?? [`First to ${t.victoryPoints}`]} />
            </span>
            <button onClick={() => onJoin(t.code)}>Join</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A table's rules as small chips (D214). */
export function RuleBadges({ badges }: { badges: string[] }) {
  return (
    <span className="rule-badges">
      {badges.map((b) => (
        <span key={b} className="rule-badge">
          {b}
        </span>
      ))}
    </span>
  );
}
