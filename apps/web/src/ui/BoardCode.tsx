/**
 * Board codes (custom matches item 1, D212): play an exact board from a code, and copy any game's board as one.
 * The code holds the whole island (packages/engine/src/maps/code.ts), so it works offline and in every lobby.
 */
import { useState } from 'react';
import { boardFairness, decodeMap, encodeMap, type ResolvedMapDef } from '@webtan/engine';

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
