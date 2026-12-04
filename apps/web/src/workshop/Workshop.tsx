/**
 * The map workshop (custom matches item 5, D216): paint your own island. One centred canvas, one row of brushes,
 * one line saying what's wrong (if anything), and the few things to do with it: see a deal, try it against bots,
 * copy its code, save. Your islands are kept on this device (store.ts).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LARGE_SHAPE,
  NUMBER_CHOICES,
  SHELF,
  WORKSHOP_RADIUS,
  blankDraft,
  decodeMap,
  draftFromMap,
  draftProblems,
  encodeMap,
  finishDraft,
  hexToPixel,
  onCanvas,
  pips,
  shelfShape,
  type DraftTile,
  type MapDraft,
  type ResolvedMapDef,
  type Terrain,
} from '@webtan/engine';
import { FairnessBadge } from '../ui/BoardCode';
import { GROUND, TerrainArt } from '../ui/terrainArt';
import { THEME } from '../ui/theme';
import { deleteMap, saveMap, savedMaps, type SavedMap } from './store';
import { PlayersMaps } from './PlayersMaps';

const R = 30;
const INK = '#2a1d12';
const TERRAINS: [Terrain, string][] = [
  ['forest', 'Forest'],
  ['hills', 'Hills'],
  ['pasture', 'Pasture'],
  ['fields', 'Fields'],
  ['mountains', 'Mountains'],
  ['desert', 'Desert'],
];

/** What a click on the canvas does. */
type Brush =
  | { kind: 'tile'; terrain: Terrain | 'random' }
  | { kind: 'sea' }
  | { kind: 'number'; number: number | 'random' };

const key = (h: { q: number; r: number }) => `${h.q},${h.r}`;

function hexPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

const dist = (h: { q: number; r: number }) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r));

/**
 * The spots shown to paint on: two rings of sea round the island (at least radius 4, at most the whole canvas),
 * so a small island fills the screen and the canvas grows as you paint toward its edge.
 */
function canvasSpots(tiles: readonly { q: number; r: number }[]): { q: number; r: number }[] {
  const radius = Math.min(WORKSHOP_RADIUS, Math.max(4, ...tiles.map((t) => dist(t) + 2)));
  const out: { q: number; r: number }[] = [];
  for (let q = -radius; q <= radius; q++)
    for (let r = -radius; r <= radius; r++)
      if (dist({ q, r }) <= radius && onCanvas({ q, r })) out.push({ q, r });
  return out;
}

/** Applies a brush to one spot; returns the same draft when nothing changes (so a drag doesn't flood undo). */
export function paint(draft: MapDraft, spot: { q: number; r: number }, brush: Brush): MapDraft {
  const i = draft.tiles.findIndex((t) => t.q === spot.q && t.r === spot.r);
  const tile = draft.tiles[i];
  let next: DraftTile | null | undefined; // undefined = no change, null = remove
  if (brush.kind === 'sea') next = tile ? null : undefined;
  else if (brush.kind === 'tile') {
    if (tile?.terrain === brush.terrain) next = undefined;
    else if (brush.terrain === 'desert') next = { q: spot.q, r: spot.r, terrain: 'desert' };
    else
      next = {
        q: spot.q,
        r: spot.r,
        terrain: brush.terrain,
        number: tile && tile.terrain !== 'desert' ? tile.number : 'random',
      };
  } else {
    if (!tile || tile.terrain === 'desert' || tile.number === brush.number) next = undefined;
    else next = { ...tile, number: brush.number };
  }
  if (next === undefined) return draft;
  const tiles = draft.tiles.slice();
  if (next === null) tiles.splice(i, 1);
  else if (i >= 0) tiles[i] = next;
  else tiles.push(next);
  return { ...draft, tiles };
}

/** The shapes you can start from. */
function starter(id: string, name: string): MapDraft {
  if (id === 'blank') return { name, tiles: [] };
  if (id === 'large')
    return { name, tiles: LARGE_SHAPE.map((h) => ({ q: h.q, r: h.r, terrain: 'random', number: 'random' })) };
  const shelf = SHELF.find((m) => m.id === id);
  if (shelf)
    return {
      name,
      tiles: shelfShape(shelf.rows).map((h) => ({ q: h.q, r: h.r, terrain: 'random', number: 'random' })),
    };
  return blankDraft(name);
}

export function Workshop({
  onBack,
  onPlay,
  openId,
}: {
  onBack: () => void;
  onPlay: (code: string) => void;
  /** An island from My islands to open (Map workshop, D256). */
  openId?: string;
}) {
  const [draft, setDraft] = useState<MapDraft>(
    () => savedMaps().find((m) => m.id === openId)?.draft ?? blankDraft(),
  );
  const [savedId, setSavedId] = useState<string | undefined>(() =>
    savedMaps().some((m) => m.id === openId) ? openId : undefined,
  );
  const [dirty, setDirty] = useState(false);
  const [undo, setUndo] = useState<MapDraft[]>([]);
  const [brush, setBrush] = useState<Brush>({ kind: 'tile', terrain: 'forest' });
  const [seed, setSeed] = useState(1);
  const [preview, setPreview] = useState(false);
  const [list, setList] = useState<SavedMap[]>(savedMaps);
  const [panel, setPanel] = useState<null | 'open' | 'new' | 'players'>(null);
  const [note, setNote] = useState('');
  const painting = useRef(false);

  const problems = useMemo(() => draftProblems(draft), [draft]);
  const dealt: ResolvedMapDef | null = useMemo(
    () => (problems.length ? null : finishDraft(draft, `deal-${seed}`).map),
    [draft, seed, problems.length],
  );

  useEffect(() => {
    const stop = () => (painting.current = false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, []);

  const change = (next: MapDraft, remember = true) => {
    if (next === draft) return;
    if (remember) setUndo((u) => [...u.slice(-49), draft]);
    setDraft(next);
    setDirty(true);
    setNote('');
  };
  const at = (spot: { q: number; r: number }, first: boolean) => {
    if (preview) return;
    const next = paint(draft, spot, brush);
    // one undo step per stroke: remember the draft only when a stroke starts
    change(next, first);
  };
  const spotFrom = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest('[data-spot]');
    const s = el?.getAttribute('data-spot');
    if (!s) return null;
    const [q, r] = s.split(',').map(Number);
    return { q: q!, r: r! };
  };

  const shown = preview && dealt ? dealt : null;
  const CANVAS = canvasSpots(draft.tiles);
  const box = (() => {
    const ps = CANVAS.map((h) => hexToPixel(h, R));
    const xs = ps.map((p) => p.x);
    const ys = ps.map((p) => p.y);
    return `${Math.min(...xs) - R} ${Math.min(...ys) - R} ${Math.max(...xs) - Math.min(...xs) + 2 * R} ${
      Math.max(...ys) - Math.min(...ys) + 2 * R
    }`;
  })();

  const save = () => {
    const id = saveMap(draft, savedId);
    setSavedId(id);
    setDirty(false);
    setList(savedMaps());
    setNote('Saved on this device.');
  };
  const open = (m: SavedMap) => {
    setDraft(m.draft);
    setSavedId(m.id);
    setDirty(false);
    setUndo([]);
    setPanel(null);
    setPreview(false);
  };

  return (
    <div className="workshop">
      <header className="workshop-head">
        <button onClick={onBack}>‹ Back</button>
        <input
          className="workshop-name"
          aria-label="Island name"
          value={draft.name}
          maxLength={30}
          onChange={(e) => change({ ...draft, name: e.target.value }, false)}
        />
        <span className="workshop-files">
          <button onClick={() => setPanel(panel === 'new' ? null : 'new')}>New</button>
          <button onClick={() => setPanel(panel === 'open' ? null : 'open')}>
            My islands ({list.length})
          </button>
          <button onClick={() => setPanel(panel === 'players' ? null : 'players')}>
            Players&rsquo; maps
          </button>
          <button className={dirty ? 'primary' : ''} onClick={save} disabled={!dirty && !!savedId}>
            {dirty || !savedId ? 'Save' : 'Saved'}
          </button>
        </span>
      </header>

      {panel === 'new' && (
        <div className="workshop-panel">
          <p className="hint">
            Start from a shape. Every tile and number starts as chance: paint over what you like.
          </p>
          <div className="workshop-starters">
            {[
              ['standard', 'Standard island'],
              ['large', 'Large island'],
              ['blank', 'Empty sea'],
              ...SHELF.map((m) => [m.id, m.name]),
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setUndo((u) => [...u, draft]);
                  setDraft(starter(id!, label === 'Empty sea' ? 'My island' : label!));
                  setSavedId(undefined);
                  setDirty(true);
                  setPanel(null);
                  setPreview(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <PasteCode
            onBoard={(map) => {
              setUndo((u) => [...u, draft]);
              setDraft(draftFromMap(map, 'Shared island'));
              setSavedId(undefined);
              setDirty(true);
              setPanel(null);
            }}
          />
        </div>
      )}
      {panel === 'players' && (
        <div className="workshop-panel">
          <PlayersMaps
            draft={draft}
            onPlay={onPlay}
            onOpen={(d) => {
              setUndo((u) => [...u, draft]);
              setDraft(d);
              setSavedId(undefined);
              setDirty(true);
              setPanel(null);
              setPreview(false);
            }}
          />
        </div>
      )}
      {panel === 'open' && (
        <div className="workshop-panel">
          {list.length === 0 && <p className="hint">Nothing saved yet. Paint an island and press Save.</p>}
          <ul className="workshop-list">
            {list.map((m) => (
              <li key={m.id}>
                <button className="workshop-open" onClick={() => open(m)}>
                  <b>{m.draft.name || 'My island'}</b>
                  <small>{m.draft.tiles.length} tiles</small>
                </button>
                <ConfirmDelete
                  onDelete={() => {
                    deleteMap(m.id);
                    setList(savedMaps());
                    if (savedId === m.id) setSavedId(undefined);
                  }}
                />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="workshop-canvas-wrap">
        <svg
          className="workshop-canvas"
          viewBox={box}
          onPointerMove={(e) => {
            if (!painting.current) return;
            const s = spotFrom(e.clientX, e.clientY);
            if (s) at(s, false);
          }}
        >
          {CANVAS.map((h) => {
            const p = hexToPixel(h, R);
            return (
              <polygon
                key={`g${key(h)}`}
                data-spot={key(h)}
                points={hexPoints(p.x, p.y, R * 0.96)}
                className="workshop-sea"
                onPointerDown={(e) => {
                  (e.target as Element).releasePointerCapture?.(e.pointerId);
                  painting.current = true;
                  at(h, true);
                }}
              />
            );
          })}
          {(shown ? shown.hexes : draft.tiles).map((t) => {
            const p = hexToPixel(t, R);
            const terrain = t.terrain as Terrain | 'random';
            const n = (t as { number?: number | 'random' }).number;
            return (
              <g key={`t${key(t)}`} data-spot={key(t)} style={{ pointerEvents: 'none' }}>
                <polygon
                  points={hexPoints(p.x, p.y, R * 0.96)}
                  fill={terrain === 'random' ? THEME.sand : GROUND[terrain][0]}
                  stroke={terrain === 'random' ? '#b59b6a' : GROUND[terrain][2]}
                  strokeWidth={2}
                  strokeDasharray={terrain === 'random' ? '4 3' : undefined}
                />
                {terrain !== 'random' && (
                  <g transform={`translate(${p.x} ${p.y}) scale(0.5)`} opacity={0.85}>
                    <TerrainArt
                      terrain={terrain}
                      seed={(t.q + 13) * 31 + t.r}
                      r={R * 2}
                      feature={{ x: 0, y: 0 }}
                    />
                  </g>
                )}
                {terrain === 'random' && (
                  <text
                    x={p.x}
                    y={p.y - 11}
                    textAnchor="middle"
                    fontSize={11}
                    fill="#7a6440"
                    fontWeight={700}
                  >
                    any
                  </text>
                )}
                {n !== undefined && <Token x={p.x} y={p.y + 3} n={n} />}
              </g>
            );
          })}
          {shown?.ports.map((port, i) => {
            const p = hexToPixel(port, R);
            const d = [0, 60, 120, 180, 240, 300][port.dir]! * (Math.PI / 180);
            const x = p.x + Math.cos(d) * R * 1.05;
            const y = p.y + Math.sin(d) * R * 1.05;
            return (
              <g key={`p${i}`} style={{ pointerEvents: 'none' }}>
                <circle cx={x} cy={y} r={9} fill={THEME.tokenCream} stroke={INK} strokeWidth={1.2} />
                <text x={x} y={y + 3.5} textAnchor="middle" fontSize={9} fontWeight={700} fill={INK}>
                  {port.type === 'any' ? '3:1' : '2:1'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="workshop-status" aria-live="polite">
        {problems.length > 0 ? (
          <span className="workshop-problem">{problems[0]}</span>
        ) : (
          <>
            <span>
              {draft.tiles.length} tiles{preview ? '' : ' · ready to play'}
            </span>
            {preview && dealt && <FairnessBadge map={dealt} players={4} />}
          </>
        )}
        {note && <span className="workshop-note">{note}</span>}
      </div>

      {!preview && (
        <div className="workshop-brushes" role="toolbar" aria-label="Brushes">
          <div className="brush-row">
            {TERRAINS.map(([t, label]) => (
              <BrushButton
                key={t}
                on={brush.kind === 'tile' && brush.terrain === t}
                onClick={() => setBrush({ kind: 'tile', terrain: t })}
                swatch={GROUND[t][0]}
                label={label}
              />
            ))}
            <BrushButton
              on={brush.kind === 'tile' && brush.terrain === 'random'}
              onClick={() => setBrush({ kind: 'tile', terrain: 'random' })}
              swatch={THEME.sand}
              label="Any tile"
              title="Dealt fresh each game, kept apart from tiles of its kind"
            />
            <BrushButton
              on={brush.kind === 'sea'}
              onClick={() => setBrush({ kind: 'sea' })}
              swatch={THEME.oceanShallow}
              label="Sea"
              title="Removes land"
            />
          </div>
          <div className="brush-row">
            {NUMBER_CHOICES.map((n) => (
              <button
                key={n}
                className={`brush-number${brush.kind === 'number' && brush.number === n ? ' on' : ''}${
                  n === 6 || n === 8 ? ' red' : ''
                }`}
                aria-pressed={brush.kind === 'number' && brush.number === n}
                onClick={() => setBrush({ kind: 'number', number: n })}
              >
                {n}
              </button>
            ))}
            <button
              className={`brush-number any${brush.kind === 'number' && brush.number === 'random' ? ' on' : ''}`}
              aria-pressed={brush.kind === 'number' && brush.number === 'random'}
              title="Placed for you by the balanced rules"
              onClick={() => setBrush({ kind: 'number', number: 'random' })}
            >
              Any
            </button>
          </div>
        </div>
      )}

      <div className="workshop-actions">
        {!preview && (
          <button
            disabled={!undo.length}
            onClick={() => {
              setDraft(undo.at(-1)!);
              setUndo(undo.slice(0, -1));
              setDirty(true);
            }}
          >
            Undo
          </button>
        )}
        <button
          className={preview ? 'primary' : ''}
          disabled={!dealt}
          onClick={() => setPreview(!preview)}
          title="See one game's board: the chance tiles and numbers dealt, and the harbours"
        >
          {preview ? 'Back to painting' : 'See a deal'}
        </button>
        {preview && <button onClick={() => setSeed(seed + 1)}>Deal again</button>}
        <button className="primary" disabled={!dealt} onClick={() => dealt && onPlay(encodeMap(dealt))}>
          Try against bots
        </button>
        <CopyCode map={dealt} />
      </div>
    </div>
  );
}

function Token({ x, y, n }: { x: number; y: number; n: number | 'random' }) {
  const red = n === 6 || n === 8;
  return (
    <g>
      <circle cx={x} cy={y} r={11} fill={THEME.tokenCream} stroke="#8a6a44" strokeWidth={1.2} />
      <text
        x={x}
        y={y + 4}
        textAnchor="middle"
        fontSize={n === 'random' ? 11 : 12}
        fontWeight={800}
        fill={red ? THEME.tokenRed : INK}
      >
        {n === 'random' ? '?' : n}
      </text>
      {n !== 'random' && (
        <text x={x} y={y + 9.5} textAnchor="middle" fontSize={5} fill={red ? THEME.tokenRed : INK}>
          {'•'.repeat(pips(n))}
        </text>
      )}
    </g>
  );
}

function BrushButton({
  on,
  onClick,
  swatch,
  label,
  title,
}: {
  on: boolean;
  onClick: () => void;
  swatch: string;
  label: string;
  title?: string;
}) {
  return (
    <button className={`brush${on ? ' on' : ''}`} aria-pressed={on} onClick={onClick} title={title}>
      <i style={{ background: swatch }} aria-hidden />
      {label}
    </button>
  );
}

function ConfirmDelete({ onDelete }: { onDelete: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className="confirm-delete">
      <button className="danger" onClick={onDelete}>
        Delete for good
      </button>
      <button onClick={() => setSure(false)}>Keep</button>
    </span>
  ) : (
    <button onClick={() => setSure(true)}>Delete</button>
  );
}

function PasteCode({ onBoard }: { onBoard: (m: ResolvedMapDef) => void }) {
  const [code, setCode] = useState('');
  const map = code.trim() ? decodeMap(code) : null;
  return (
    <label className="board-code-field">
      Or open a board code{' '}
      <input
        value={code}
        spellCheck={false}
        placeholder="e.g. 1A2B3-C4D5E-..."
        onChange={(e) => setCode(e.target.value)}
      />
      {code.trim() && !map && <small className="bad">That code is not a board.</small>}
      {map && (
        <button className="primary" onClick={() => onBoard(map)}>
          Open this board ({map.hexes.length} tiles)
        </button>
      )}
    </label>
  );
}

function CopyCode({ map }: { map: ResolvedMapDef | null }) {
  const [shown, setShown] = useState<string | null>(null);
  // which deal was copied: a new deal shows the button fresh again
  const [copiedFor, setCopiedFor] = useState<ResolvedMapDef | null>(null);
  const copied = !!map && copiedFor === map;
  return (
    <>
      <button
        disabled={!map}
        title="The code of this deal: paste it into New game or a lobby (Map: From a board code)"
        onClick={async () => {
          if (!map) return;
          const code = encodeMap(map);
          try {
            await navigator.clipboard.writeText(code);
            setCopiedFor(map);
            setShown(null);
          } catch {
            setShown(code);
          }
        }}
      >
        {copied ? 'Board code copied' : 'Copy board code'}
      </button>
      {shown && <code className="board-code-shown">{shown}</code>}
    </>
  );
}
