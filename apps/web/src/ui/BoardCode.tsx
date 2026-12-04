/**
 * Board codes (custom matches item 1, D212): play an exact board from a code, and copy any game's board as one.
 * The code holds the whole island (packages/engine/src/maps/code.ts), so it works offline and in every lobby.
 */
import { useEffect, useState } from 'react';
import {
  SHELF,
  boardFairness,
  decodeMap,
  encodeMap,
  finishDraft,
  shelfMap,
  type MapKind,
  type ResolvedMapDef,
} from '@webtan/engine';
import { playableMaps } from '../workshop/store';
import { dealCode, loadShelf } from '../workshop/PlayersMaps';
import type { PublishedMap } from '@webtan/protocol';

export const MAP_KINDS: [MapKind, string][] = [
  ['randomConstrained', 'Random (balanced numbers)'],
  ['spread', 'Random (resources spread out)'],
  ['fullyRandom', 'Random (anything goes)'],
  ['classic', 'Classic layout'],
];

/** What a typed code says: nothing yet, a board, or not a board. */
export function readCode(code: string): { map: ResolvedMapDef | null; note: string; bad: boolean } {
  if (!code.trim())
    return { map: null, note: 'Paste a board code from a friend, a replay or the win screen.', bad: false };
  const map = decodeMap(code);
  if (!map) return { map: null, note: 'That code is not a board. Check it and try again.', bad: true };
  const land = map.hexes.length;
  return { map, note: `Board found: ${land} tiles, ${map.ports.length} harbours.`, bad: false };
}

const RATING_NAME = { fair: 'Fair', uneven: 'A little uneven', wild: 'Wild' } as const;
const RATING_HELP = {
  fair: 'Every seat gets a good start and every resource has decent numbers.',
  uneven: 'Some seats or resources are better off. Fine for a casual game.',
  wild: 'Luck of the board will matter a lot. Pick it for fun, not for a fair contest.',
} as const;

/** The fairness meter (D213): a rating and, when it isn't fair, the reasons in plain words. */
export function FairnessBadge({ map, players = 4 }: { map: ResolvedMapDef; players?: number }) {
  const f = boardFairness(map, players);
  return (
    <div className={`fairness fair-${f.rating}`}>
      <span className="fair-badge" title={RATING_HELP[f.rating]}>
        <i aria-hidden />
        Board: {RATING_NAME[f.rating]}
      </span>
      {f.notes.length > 0 && (
        <ul>
          {f.notes.slice(0, 3).map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The Map choice: the generated kinds, or "From a board code" with a box for the code. */
export function BoardChoice({
  kind,
  code,
  useCode,
  onKind,
  onCode,
  onUseCode,
  players = 4,
}: {
  kind: MapKind;
  code: string;
  useCode: boolean;
  onKind: (k: MapKind) => void;
  onCode: (c: string) => void;
  onUseCode: (on: boolean) => void;
  /** Seats at the table, for the fairness meter's start-spot check. */
  players?: number;
}) {
  const read = readCode(code);
  const [mine] = useState(playableMaps);
  // the most liked players' maps (D222), when the game server is there
  const [shelf, setShelf] = useState<PublishedMap[]>([]);
  useEffect(() => {
    let live = true;
    loadShelf('top').then(
      (s) => live && setShelf(s.maps.slice(0, 10)),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      <label>
        Map{' '}
        <select
          value={useCode ? 'code' : kind}
          onChange={(e) => {
            if (e.target.value === 'code') return onUseCode(true);
            if (e.target.value.startsWith('pub:')) {
              const m = shelf.find((x) => String(x.id) === e.target.value.slice(4));
              const code = m && dealCode(m.draft, `pick-${m.id}`);
              if (!code) return;
              onUseCode(true);
              return onCode(code);
            }
            if (e.target.value.startsWith('mine:')) {
              // one of your workshop islands (D216): dealt now, then played like any board code
              const m = mine.find((x) => x.id === e.target.value.slice(5));
              const dealt = m && finishDraft(m.draft, `pick-${Date.now()}`).map;
              if (!dealt) return;
              onUseCode(true);
              return onCode(encodeMap(dealt));
            }
            onUseCode(false);
            onKind(e.target.value as MapKind);
          }}
        >
          <optgroup label="Random islands">
            {MAP_KINDS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </optgroup>
          <optgroup label="Map shelf">
            {SHELF.map((m) => (
              <option key={m.id} value={`shelf:${m.id}`}>
                {m.name} ({m.players[0]}-{m.players[1]} players)
              </option>
            ))}
          </optgroup>
          {mine.length > 0 && (
            <optgroup label="My islands">
              {mine.map((m) => (
                <option key={m.id} value={`mine:${m.id}`}>
                  {m.draft.name || 'My island'}
                </option>
              ))}
            </optgroup>
          )}
          {shelf.length > 0 && (
            <optgroup label="Players' maps">
              {shelf.map((m) => (
                <option key={m.id} value={`pub:${m.id}`}>
                  {m.name} by {m.author}
                </option>
              ))}
            </optgroup>
          )}
          <option value="code">From a board code</option>
        </select>
      </label>
      {!useCode && kind.startsWith('shelf:') && <ShelfNote id={kind.slice(6)} players={players} />}
      {useCode && (
        <label className="board-code-field">
          Board code{' '}
          <input
            value={code}
            spellCheck={false}
            autoCapitalize="characters"
            placeholder="e.g. 1A2B3-C4D5E-..."
            aria-invalid={read.bad}
            onChange={(e) => onCode(e.target.value)}
          />
          <small className={read.bad ? 'bad' : read.map ? 'good' : ''}>{read.note}</small>
        </label>
      )}
      {useCode && read.map && <FairnessBadge map={read.map} players={players} />}
    </>
  );
}

/** A shelf map's one-line description, and a word if the table has more or fewer seats than it suits. */
function ShelfNote({ id, players }: { id: string; players: number }) {
  const m = shelfMap(id);
  if (!m) return null;
  const [lo, hi] = m.players;
  return (
    <p className="hint shelf-note">
      {m.blurb} New tiles every game.
      {(players < lo || players > hi) && ` Made for ${lo} to ${hi} players.`}
    </p>
  );
}

/** "Copy board code" for a finished game, a replay or the game menu. Falls back to showing the code to read out. */
export function CopyBoardCode({
  getMap,
  label = 'Copy board code',
}: {
  getMap: () => Promise<ResolvedMapDef>;
  label?: string;
}) {
  const [state, setState] = useState<{ code: string; copied: boolean } | null>(null);
  return (
    <>
      <button
        onClick={async () => {
          const code = encodeMap(await getMap());
          try {
            await navigator.clipboard.writeText(code);
            setState({ code, copied: true });
          } catch {
            setState({ code, copied: false });
          }
        }}
        title="A code that holds this whole board: paste it into New game or a lobby (Map: From a board code) to play it again"
      >
        {state?.copied ? 'Board code copied' : label}
      </button>
      {state && !state.copied && <code className="board-code-shown">{state.code}</code>}
    </>
  );
}
