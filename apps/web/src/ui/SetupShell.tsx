/**
 * The table setup frame (D223), shared by New game and the online table: one centred card with three tabs,
 * Players, Island and Rules, so only one part of the setup is in front of you at a time, and a footer that always
 * shows what you'll get and the Start button (owner 2026-12-05: "a lot just instantly thrown in your face",
 * "I'd like this table/screen centered").
 */
import { useState, type ReactNode } from 'react';

export interface SetupTab {
  id: string;
  label: string;
  /** A short word under the tab name: "4 players", "Lagoon", "3 changed". */
  sub?: string;
  body: ReactNode;
}

export function SetupShell({
  title,
  badge,
  top,
  tabs,
  summary,
  actions,
  first,
}: {
  /** The tab to open on (default the first). */
  first?: string;
  title: ReactNode;
  badge?: ReactNode;
  /** Shown above the tabs on every tab (the table code, a ranked note). */
  top?: ReactNode;
  tabs: SetupTab[];
  /** One line saying what the game will be. */
  summary?: ReactNode;
  actions: ReactNode;
}) {
  const [active, setActive] = useState(first ?? tabs[0]!.id);
  const tab = tabs.find((t) => t.id === active) ?? tabs[0]!;
  return (
    <div className="menu-card form setup-shell">
      <div className="setup-head">
        <h3>{title}</h3>
        {badge}
      </div>
      {top}
      {tabs.length > 1 && (
        <div className="setup-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tab.id}
              className={t.id === tab.id ? 'on' : ''}
              onClick={() => setActive(t.id)}
            >
              <span>{t.label}</span>
              {t.sub && <small>{t.sub}</small>}
            </button>
          ))}
        </div>
      )}
      <div className="setup-body" role="tabpanel">
        {tab.body}
      </div>
      <div className="setup-foot">
        {summary && <p className="setup-summary">{summary}</p>}
        <div className="pick-row">{actions}</div>
      </div>
    </div>
  );
}
