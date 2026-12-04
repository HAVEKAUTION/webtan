/**
 * Online > Cup (D219): this week's cup, your run so far, and the week's best runs. "Play a cup match" queues you
 * with other cup players; a run ends at 5 wins or 3 losses, and you can start another straight away.
 */
import { useEffect, useState } from 'react';
import {
  CUP_FINALIST_WINS,
  CUP_MAX_LOSSES,
  CUP_MAX_WINS,
  cupRules,
  mapName,
  type Cup,
  type CupRun,
} from '@webtan/protocol';
import { shelfMap } from '@webtan/engine';
import { call } from '../account/account';
import { RankedQueue } from './RankedQueue';

interface CupInfo {
  cup: Cup;
  run: CupRun | null;
  best: CupRun | null;
  board: { name: string; friendCode: string; wins: number; losses: number; games: number }[];
  inQueue: number;
}

const DAY = 24 * 60 * 60 * 1000;
const RULE_NAMES = {
  standard: 'Standard rules',
  quick: 'Quick game rules',
  competitive: 'Competitive rules',
};

/** Wins as filled circles and losses as crosses, so a run reads at a glance. */
export function RunMarks({ run }: { run: Pick<CupRun, 'wins' | 'losses'> }) {
  return (
    <span className="run-marks" aria-label={`${run.wins} wins, ${run.losses} losses`}>
      <span className="run-wins">
        {Array.from({ length: CUP_MAX_WINS }, (_, i) => (
          <i key={i} className={i < run.wins ? 'on' : ''} />
        ))}
      </span>
      <span className="run-losses">
        {Array.from({ length: CUP_MAX_LOSSES }, (_, i) => (
          <i key={i} className={i < run.losses ? 'on' : ''} />
        ))}
      </span>
    </span>
  );
}

export function CupPanel({ signedIn, onTable }: { signedIn: boolean; onTable: (table: string) => void }) {
  const [info, setInfo] = useState<CupInfo | null>(null);
  const [error, setError] = useState('');
  const [queue, setQueue] = useState(false);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    let live = true;
    call<CupInfo>('/api/cup').then(
      (i) => live && setInfo(i),
      (e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load the cup.'),
    );
    return () => {
      live = false;
    };
  }, [queue]);
  if (error) return <p className="error">{error}</p>;
  if (!info) return <p className="hint">Loading this week&rsquo;s cup...</p>;
  const { cup, run, best, board } = info;
  const shelf = cup.mapKind.startsWith('shelf:') ? shelfMap(cup.mapKind.slice(6)) : undefined;
  const days = Math.max(1, Math.ceil((cup.endsAt - now) / DAY));
  const rules = cupRules(cup, 4);
  return (
    <div className="cup-panel">
      <div className="cup-head">
        <small>This week&rsquo;s cup, {days === 1 ? 'last day' : `${days} days left`}</small>
        <b>{cup.name}</b>
        <span className="hint">
          {mapName(cup.mapKind)}
          {shelf ? `: ${shelf.blurb}` : ''} {RULE_NAMES[cup.rules]}, first to {rules.victoryPoints}.
        </span>
      </div>
      <div className="cup-run">
        {run && run.games > 0 ? (
          <>
            <span>Your run</span>
            <RunMarks run={run} />
          </>
        ) : (
          <span className="hint">
            Play matches against other cup players. First place wins, second is safe, lower is a loss. Your
            run ends at {CUP_MAX_WINS} wins or {CUP_MAX_LOSSES} losses.
          </span>
        )}
      </div>
      {signedIn ? (
        <button className="primary" onClick={() => setQueue(true)}>
          {run && run.games > 0 ? 'Play your next cup match' : 'Start a cup run'}
        </button>
      ) : (
        <p className="hint">Sign in (Profile, Account) to play in the cup.</p>
      )}
      {best && (
        <small className="hint">
          Your best run this week: {best.wins} win{best.wins === 1 ? '' : 's'}, {best.losses} loss
          {best.losses === 1 ? '' : 'es'}.
        </small>
      )}
      <small className="hint">
        Rewards: {CUP_FINALIST_WINS} wins in a run earns the Cup finalist title; all {CUP_MAX_WINS}, the
        Golden cup card and the Cup champion title.
      </small>
      {board.length > 0 && (
        <ol className="cup-board">
          {board.slice(0, 10).map((r) => (
            <li key={r.friendCode}>
              <span>{r.name}</span>
              <RunMarks run={r} />
            </li>
          ))}
        </ol>
      )}
      {queue && (
        <RankedQueue
          path="/api/cup/queue"
          cup={cup.name}
          onFound={(table) => {
            setQueue(false);
            onTable(table);
          }}
          onClose={() => setQueue(false)}
        />
      )}
    </div>
  );
}
