/**
 * Online > Cup (D219): this week's cup, your run so far, and the week's best runs. "Play a cup match" queues you
 * with other cup players; a run ends at 5 wins or 3 losses, and you can start another straight away.
 */
import { useEffect, useState } from 'react';
import {
  CUP_FINALIST_WINS,
  CUP_MAX_LOSSES,
  CUP_MAX_WINS,
  RANKED_MIN_GAMES,
  cupRules,
  mapName,
  type Cup,
  type CupRun,
} from '@webtan/protocol';
import { shelfMap } from '@webtan/engine';
import { call } from '../account/account';
import { RankedQueue } from './RankedQueue';
import { MapThumb, thumbCells } from './MapPicker';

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
  const going = !!run && run.games > 0;
  const top = Math.max(best?.wins ?? 0, run?.wins ?? 0);
  return (
    <div className="cup-panel">
      <div className="cup-head">
        <MapThumb cells={thumbCells(cup.mapKind)} />
        <span className="cup-title">
          <small>Weekly cup</small>
          <b>{cup.name}</b>
          <span className="cup-chips">
            <span title={shelf?.blurb}>{mapName(cup.mapKind)}</span>
            <span>{RULE_NAMES[cup.rules]}</span>
            <span>First to {rules.victoryPoints}</span>
            <span className="cup-days">{days === 1 ? 'Last day' : `${days} days left`}</span>
          </span>
        </span>
      </div>

      <div className="cup-run">
        {going ? (
          <>
            <span className="cup-label">Your run</span>
            <RunMarks run={run} />
            <small className="hint">
              {CUP_MAX_WINS - run.wins} win{CUP_MAX_WINS - run.wins === 1 ? '' : 's'} to go,{' '}
              {CUP_MAX_LOSSES - run.losses} loss{CUP_MAX_LOSSES - run.losses === 1 ? '' : 'es'} left
            </small>
          </>
        ) : (
          <span className="cup-how">
            <span className="win">1st: win</span>
            <span className="safe">2nd: safe</span>
            <span className="loss">Lower: loss</span>
            <small className="hint">
              A run ends at {CUP_MAX_WINS} wins or {CUP_MAX_LOSSES} losses. Opens after {RANKED_MIN_GAMES}{' '}
              finished online games
            </small>
          </span>
        )}
      </div>

      {signedIn ? (
        <button className="primary cup-play" onClick={() => setQueue(true)}>
          {going ? 'Play your next cup match' : 'Start a cup run'}
        </button>
      ) : (
        <p className="setup-note">Sign in (Profile, Account) to play in the cup.</p>
      )}

      <div className="cup-rewards">
        <span className={`cup-reward ${top >= CUP_FINALIST_WINS ? 'won' : ''}`}>
          <b>{CUP_FINALIST_WINS} wins</b>
          <small>Cup finalist title</small>
        </span>
        <span className={`cup-reward gold ${top >= CUP_MAX_WINS ? 'won' : ''}`}>
          <b>{CUP_MAX_WINS} wins</b>
          <small>Golden cup card and Cup champion title</small>
        </span>
      </div>
      {best && best.games > 0 && (best.wins !== run?.wins || best.losses !== run?.losses) && (
        <small className="hint">
          Best run this week: <RunMarks run={best} />
        </small>
      )}

      {board.length > 0 && (
        <>
          <span className="cup-label">This week&rsquo;s best runs</span>
          <ol className="cup-board">
            {board.slice(0, 10).map((r, i) => (
              <li key={r.friendCode}>
                <small>{i + 1}.</small>
                <span className="cup-name">{r.name}</span>
                <RunMarks run={r} />
              </li>
            ))}
          </ol>
        </>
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
