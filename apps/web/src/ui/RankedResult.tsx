/**
 * After a ranked game (D148): everyone's place and rating change, counted by the server. Shown at the top of the
 * end-of-game progress tab; nothing for unranked or solo games.
 */
import { useSyncExternalStore } from 'react';
import type { LobbyState } from '@webtan/protocol';
import type { Session } from '../session/types';
import { RunMarks } from './CupPanel';

const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];

export function RankedResult({ session, me }: { session: Session; me: number | null }) {
  const lobby = session as Session & { lobby?: LobbyState | null };
  const result = useSyncExternalStore(session.subscribe, () => lobby.lobby?.rankedResult ?? null);
  if (!result) return null;
  const cup = result.some((r) => r.cup);
  return (
    <div className="ranked-result" role="status">
      <div className="ranked-title">{cup ? 'Cup result' : 'Ranked result'}</div>
      {[...result]
        .sort((a, b) => a.place - b.place)
        .map((r) => {
          const d = r.after - r.before;
          return (
            <div key={r.seat} className={`ranked-row ${r.seat === me ? 'me' : ''}`}>
              <span className="ranked-place">{ORD[r.place] ?? r.place}</span>
              <span className="ranked-name">
                {r.name}
                {r.abandoned && <small> left the game</small>}
              </span>
              {r.cup ? (
                <>
                  <RunMarks run={r.cup} />
                  <b className={r.cup.outcome === 'loss' ? 'down' : 'up'}>
                    {r.cup.outcome === 'win' ? 'Win' : r.cup.outcome === 'safe' ? 'Safe' : 'Loss'}
                    {r.cup.done ? ', run over' : ''}
                  </b>
                </>
              ) : (
                <>
                  <span className="ranked-rating">{r.after}</span>
                  <b className={d >= 0 ? 'up' : 'down'}>{d >= 0 ? `+${d}` : `−${-d}`}</b>
                </>
              )}
            </div>
          );
        })}
    </div>
  );
}
