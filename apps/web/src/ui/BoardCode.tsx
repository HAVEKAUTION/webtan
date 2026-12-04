/**
 * Board codes (custom matches item 1, D212): play an exact board from a code, and copy any game's board as one.
 * The code holds the whole island (packages/engine/src/maps/code.ts), so it works offline and in every lobby.
 */
import { useState } from 'react';
import { decodeMap, encodeMap, type MapKind, type ResolvedMapDef } from '@webtan/engine';

export const MAP_KINDS: [MapKind, string][] = [
  ['randomConstrained', 'Random (balanced numbers)'],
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

/** The Map choice: the generated kinds, or "From a board code" with a box for the code. */
export function BoardChoice({
  kind,
  code,
  useCode,
  onKind,
  onCode,
  onUseCode,
}: {
  kind: MapKind;
  code: string;
  useCode: boolean;
  onKind: (k: MapKind) => void;
  onCode: (c: string) => void;
  onUseCode: (on: boolean) => void;
}) {
  const read = readCode(code);
  return (
    <>
      <label>
        Map{' '}
        <select
          value={useCode ? 'code' : kind}
          onChange={(e) => {
            if (e.target.value === 'code') return onUseCode(true);
            onUseCode(false);
            onKind(e.target.value as MapKind);
          }}
        >
          {MAP_KINDS.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
          <option value="code">From a board code</option>
        </select>
      </label>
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
    </>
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
