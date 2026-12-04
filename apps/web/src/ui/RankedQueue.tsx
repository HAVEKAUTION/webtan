/**
 * Ranked matchmaking (D161): "Play ranked" puts you in the server's queue; this shows how long you've waited and
 * how wide the rating range has grown, and takes you to your table when one is made. Closing it leaves the queue
 * (free); closing the page does too, after a few seconds.
 */
import { featuredRanked, mapName } from '@webtan/protocol';
import { useEffect, useRef, useState } from 'react';
import { call } from '../account/account';
import { apiBase, discordAuthHeader } from '../discord/discord';

type Status =
  | { state: 'none' }
  | { state: 'waiting'; waitedMs: number; range: number; inQueue: number }
  | { state: 'found'; table: string };

const leave = (path: string) =>
  fetch(apiBase() + path, {
    method: 'DELETE',
    headers: discordAuthHeader(),
    credentials: 'same-origin',
    keepalive: true,
  }).catch(() => {});

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function RankedQueue({
  onFound,
  onClose,
  path = '/api/ranked/queue',
  cup,
}: {
  onFound: (table: string) => void;
  onClose: () => void;
  /** The cup's queue (D219) uses the same window. */
  path?: string;
  cup?: string;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const found = useRef(false);
  // the latest callback, so a parent re-render never restarts (leaves and rejoins) the queue
  const foundCb = useRef(onFound);
  useEffect(() => {
    foundCb.current = onFound;
  });
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const handle = (s: Status) => {
      if (!live) return;
      setStatus(s);
      if (s.state === 'found' && !found.current) {
        found.current = true;
        foundCb.current(s.table);
        return;
      }
      if (s.state === 'none') return setError('You left the queue.');
      timer = setTimeout(poll, 2000);
    };
    const fail = (e: unknown) => live && setError(e instanceof Error ? e.message : 'Something went wrong.');
    const poll = () => void call<Status>(path).then(handle, fail);
    void call<Status>(path, {}).then(handle, fail);
    const bye = () => void leave(path);
    window.addEventListener('pagehide', bye);
    return () => {
      live = false;
      clearTimeout(timer);
      window.removeEventListener('pagehide', bye);
      if (!found.current) void leave(path);
    };
  }, [path]);
  const waiting = status?.state === 'waiting' ? status : null;
  const [featuredName] = useState(() => mapName(featuredRanked(Date.now()).mapKind));
  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="dialog ranked-queue"
        role="dialog"
        aria-label={cup ? 'Finding a cup match' : 'Finding a ranked game'}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{error ? (cup ?? 'Ranked') : 'Finding players'}</h3>
        {error ? (
          <p className="error">{error}</p>
        ) : (
          <>
            <p className="rq-clock" aria-live="polite">
              {waiting ? clock(waiting.waitedMs) : '0:00'}
            </p>
            <p className="hint">
              {!waiting
                ? 'Joining the queue...'
                : cup
                  ? `Looking for 3 or 4 cup players on a run like yours. ${waiting.inQueue} in the queue.`
                  : `Looking for 3 or 4 players within ${waiting.range} rating of you. ${waiting.inQueue} in the queue.`}
            </p>
            <p className="hint">
              {cup
                ? 'First place is a win, second is safe, lower is a loss. Leaving a match counts as a loss.'
                : `Standard rules on this fortnight\u2019s map (${featuredName}), to 10 points, with a turn timer. Leaving a ranked game once it starts costs rating.`}
            </p>
          </>
        )}
        <button onClick={onClose}>{error ? 'Close' : 'Leave the queue'}</button>
      </section>
    </div>
  );
}
