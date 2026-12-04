/**
 * Players' maps (custom matches item 10, D222): the shelf of islands players published from the workshop, and
 * publishing your own. Like the ones you enjoy (likes rank the shelf), play one against bots, open a copy to
 * change, or report one that shouldn't be there (enough reports hide it by themselves).
 */
import { useEffect, useState } from 'react';
import { draftProblems, encodeMap, finishDraft, type MapDraft } from '@webtan/engine';
import { publishBlock, type PublishStatus, type PublishedMap } from '@webtan/protocol';
import { ApiError, call } from '../account/account';
import { apiBase, discordAuthHeader } from '../discord/discord';

interface Shelf {
  maps: PublishedMap[];
  you: PublishStatus;
}

export function loadShelf(sort: 'top' | 'new' = 'top'): Promise<Shelf> {
  return call<Shelf>(`/api/maps?sort=${sort}`);
}

/** One deal of a published island, as a board code ready to play. */
export function dealCode(draft: PublishedMap['draft'], salt: string): string | null {
  const map = finishDraft(draft as MapDraft, `${salt}-${Date.now()}`).map;
  return map ? encodeMap(map) : null;
}

export function PlayersMaps({
  draft,
  onPlay,
  onOpen,
}: {
  /** The island on the canvas, for Publish; absent in the Map workshop's Players' maps tab (publish from Build). */
  draft?: MapDraft;
  onPlay: (code: string) => void;
  onOpen: (d: MapDraft) => void;
}) {
  const [sort, setSort] = useState<'top' | 'new'>('top');
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    loadShelf(sort).then(
      (s) => live && (setShelf(s), setError('')),
      (e: unknown) =>
        live && setError(e instanceof ApiError ? e.message : 'The game server could not be reached.'),
    );
    return () => {
      live = false;
    };
  }, [sort, tick]);
  const refresh = () => setTick((t) => t + 1);
  const block = shelf ? publishBlock(shelf.you, now) : null;
  const problems = draft ? draftProblems(draft) : [];

  const publish = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      await call('/api/maps', { name: draft.name, draft });
      setNote(`${draft.name} is on the shelf.`);
      setSort('new');
      refresh();
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not publish.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="players-maps">
      {draft && (
        <div className="publish-row">
          <button
            className="primary"
            disabled={busy || !shelf || !!block || problems.length > 0}
            onClick={() => void publish()}
          >
            Publish {draft.name || 'this island'}
          </button>
          <small className="hint">{note || problems[0] || block || ''}</small>
        </div>
      )}
      <div className="settings-tabs" role="tablist">
        {(['top', 'new'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={sort === s} onClick={() => setSort(s)}>
            {s === 'top' ? 'Most liked' : 'Newest'}
          </button>
        ))}
      </div>
      {error && <p className="hint">{error}</p>}
      {shelf && shelf.maps.length === 0 && <p className="hint">No islands published yet. Be the first.</p>}
      <ul className="workshop-list">
        {shelf?.maps.map((m) => (
          <PublishedRow
            key={m.id}
            map={m}
            signedIn={shelf.you.signedIn}
            onPlay={() => {
              const code = dealCode(m.draft, `shelf-${m.id}`);
              if (code) onPlay(code);
            }}
            onOpen={() => onOpen({ name: `${m.name} (copy)`, tiles: m.draft.tiles as MapDraft['tiles'] })}
            onChanged={refresh}
          />
        ))}
      </ul>
    </div>
  );
}

function PublishedRow({
  map,
  signedIn,
  onPlay,
  onOpen,
  onChanged,
}: {
  map: PublishedMap;
  signedIn: boolean;
  onPlay: () => void;
  onOpen: () => void;
  onChanged: () => void;
}) {
  const [sure, setSure] = useState<null | 'report' | 'remove'>(null);
  const [done, setDone] = useState('');
  const send = async (path: string, body: unknown, method = 'POST') => {
    try {
      if (method === 'DELETE')
        await fetch(apiBase() + path, { method, headers: discordAuthHeader(), credentials: 'same-origin' });
      else await call(path, body);
      onChanged();
    } catch (e) {
      setDone(e instanceof Error ? e.message : 'Something went wrong.');
    }
  };
  return (
    <li className="published-map">
      <span className="published-name">
        <b>{map.name}</b>
        <small>
          by {map.author} · {map.tiles} tiles · {map.likes} like{map.likes === 1 ? '' : 's'}
        </small>
      </span>
      <span className="published-actions">
        <button className="primary" onClick={onPlay} title="Play a fresh deal of this island against bots">
          Play
        </button>
        <button onClick={onOpen} title="Open a copy in the workshop to change it">
          Copy
        </button>
        {signedIn && !map.mine && (
          <button
            aria-pressed={map.liked}
            className={map.liked ? 'on' : ''}
            onClick={() => void send(`/api/maps/${map.id}/like`, { on: !map.liked })}
          >
            {map.liked ? 'Liked' : 'Like'}
          </button>
        )}
        {signedIn &&
          !map.mine &&
          !done &&
          (sure === 'report' ? (
            <button
              className="danger"
              onClick={() => {
                setSure(null);
                setDone('Reported. Thank you.');
                void send(`/api/maps/${map.id}/report`, {});
              }}
            >
              Report it
            </button>
          ) : (
            <button
              onClick={() => setSure('report')}
              title="Report a rude name or an island that shouldn't be here"
            >
              Report
            </button>
          ))}
        {map.mine &&
          (sure === 'remove' ? (
            <button className="danger" onClick={() => void send(`/api/maps/${map.id}`, null, 'DELETE')}>
              Take it down
            </button>
          ) : (
            <button onClick={() => setSure('remove')}>Take down</button>
          ))}
        {done && <small className="hint">{done}</small>}
      </span>
    </li>
  );
}
