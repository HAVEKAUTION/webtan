/**
 * The island picker (setup rework, D223; owner 2026-12-05: "the map area could be refined to be easier", the old
 * description line was hard to tell apart). Instead of one long dropdown with a line of text under it: a row of
 * kinds (Random, Map shelf, My islands, Players' maps, Board code) and, for the kind picked, cards with a small
 * drawing of the island's shape, its name and one line about it. The picked card is the ringed one.
 */
import { useEffect, useState } from 'react';
import {
  BIOMES,
  BIOME_IDS,
  SHELF,
  encodeMap,
  finishDraft,
  shelfShape,
  type BiomeId,
  type IslandChoice,
  type MapKind,
} from '@webtan/engine';
import type { PublishedMap } from '@webtan/protocol';
import { playableMaps } from '../workshop/store';
import { dealCode, loadShelf } from '../workshop/PlayersMaps';
import { FairnessBadge, readCode } from './BoardCode';
import { THEME } from './theme';
import { Select } from './Select';

type Cell = { q: number; r: number; fill?: string };
type Cat = 'random' | 'shelf' | 'mine' | 'players' | 'code';

const TERRAIN_FILLS = [
  THEME.terrain.forest,
  THEME.terrain.fields,
  THEME.terrain.pasture,
  THEME.terrain.hills,
  THEME.terrain.mountains,
];

/** The 19-tile island, centred on (0, 0). */
const STANDARD: Cell[] = [];
for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) STANDARD.push({ q, r });

/** A fixed, made-up colouring so the random cards don't look alike: mixed for balanced, clumped for anything goes. */
function coloured(cells: Cell[], style: 'mixed' | 'spread' | 'clumped' | 'classic'): Cell[] {
  return cells.map((c, i) => {
    if (c.q === 0 && c.r === 0 && style !== 'spread') return { ...c, fill: THEME.terrain.desert };
    const k =
      style === 'clumped'
        ? Math.abs(Math.floor((c.q + 2) / 2) + 2 * Math.floor((c.r + 2) / 2))
        : style === 'spread'
          ? (c.q - c.r * 2 + 15) % 5
          : style === 'classic'
            ? (i * 2) % 5
            : (i * 7 + c.q * 3) % 5;
    return { ...c, fill: TERRAIN_FILLS[k % 5] };
  });
}

const RANDOM_KINDS: { kind: MapKind; name: string; blurb: string; cells: Cell[] }[] = [
  {
    kind: 'randomConstrained',
    name: 'Balanced',
    blurb: 'A new island every game. Busy numbers never sit side by side.',
    cells: coloured(STANDARD, 'mixed'),
  },
  {
    kind: 'spread',
    name: 'Spread out',
    blurb: 'Like Balanced, and the same resource never bunches up.',
    cells: coloured(STANDARD, 'spread'),
  },
  {
    kind: 'fullyRandom',
    name: 'Anything goes',
    blurb: 'Tiles and numbers land wherever they land. Swingy.',
    cells: coloured(STANDARD, 'clumped'),
  },
  {
    kind: 'classic',
    name: 'Classic',
    blurb: 'The same fixed island every time. Good for learning.',
    cells: coloured(STANDARD, 'classic'),
  },
];

export const draftCells = (tiles: { q: number; r: number; terrain: string }[]): Cell[] =>
  tiles.map((t) => ({
    q: t.q,
    r: t.r,
    fill:
      t.terrain === 'random'
        ? THEME.sand
        : ((THEME.terrain as Record<string, string>)[t.terrain] ?? THEME.sand),
  }));

/** The drawing for a map kind (the cup and featured map use it too). */
export function thumbCells(kind: MapKind): Cell[] {
  if (kind.startsWith('shelf:')) {
    const m = SHELF.find((x) => x.id === kind.slice(6));
    if (m) return shelfShape(m.rows).map((h) => ({ q: h.q, r: h.r }));
  }
  return (RANDOM_KINDS.find((x) => x.kind === kind) ?? RANDOM_KINDS[0]!).cells;
}

/** A small drawing of an island's shape. */
export function MapThumb({ cells }: { cells: Cell[] }) {
  if (!cells.length) return <svg className="map-thumb" viewBox="0 0 10 10" aria-hidden />;
  const pts = cells.map((c) => ({ x: Math.sqrt(3) * (c.q + c.r / 2), y: 1.5 * c.r, fill: c.fill }));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs) - 1;
  const minY = Math.min(...ys) - 1.1;
  const w = Math.max(...xs) + 1 - minX;
  const h = Math.max(...ys) + 1.1 - minY;
  const hex = [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return `${(0.94 * Math.cos(a)).toFixed(3)},${(0.94 * Math.sin(a)).toFixed(3)}`;
    })
    .join(' ');
  return (
    <svg className="map-thumb" viewBox={`${minX} ${minY} ${w} ${h}`} aria-hidden>
      {pts.map((p, i) => (
        <polygon
          key={i}
          points={hex}
          transform={`translate(${p.x.toFixed(3)} ${p.y.toFixed(3)})`}
          fill={p.fill ?? THEME.sand}
          stroke="#00000040"
          strokeWidth={0.08}
        />
      ))}
    </svg>
  );
}

export function MapCard({
  name,
  blurb,
  meta,
  warn,
  cells,
  on,
  onPick,
}: {
  name: string;
  blurb: string;
  meta?: string;
  warn?: boolean;
  cells: Cell[];
  on: boolean;
  onPick: () => void;
}) {
  return (
    <button type="button" className={`map-card ${on ? 'on' : ''}`} aria-pressed={on} onClick={onPick}>
      <MapThumb cells={cells} />
      <span className="map-card-text">
        <b>{name}</b>
        <small>{blurb}</small>
        {meta && <span className={`map-card-meta ${warn ? 'warn' : ''}`}>{meta}</span>}
      </span>
    </button>
  );
}

export function MapPicker({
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
  /** Seats at the table: the fairness meter and the shelf's "made for" line. */
  players?: number;
}) {
  const [mine] = useState(playableMaps);
  const [shelf, setShelf] = useState<PublishedMap[]>([]);
  useEffect(() => {
    let live = true;
    loadShelf('top').then(
      (s) => live && setShelf(s.maps.slice(0, 12)),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  /** Which workshop or players' island the current board code was dealt from (its card stays ringed). */
  const [picked, setPicked] = useState<string | null>(null);
  const [cat, setCat] = useState<Cat>(useCode ? 'code' : kind.startsWith('shelf:') ? 'shelf' : 'random');
  const read = readCode(code);
  const pickDealt = (key: string, dealt: string | null) => {
    if (!dealt) return;
    setPicked(key);
    onUseCode(true);
    onCode(dealt);
  };
  const pickKind = (k: MapKind) => {
    setPicked(null);
    onUseCode(false);
    onKind(k);
  };
  const cats: [Cat, string][] = [
    ['random', 'Random'],
    ['shelf', 'Map shelf'],
    ...(mine.length ? ([['mine', 'My islands']] as [Cat, string][]) : []),
    ...(shelf.length ? ([['players', 'Players’ maps']] as [Cat, string][]) : []),
    ['code', 'Board code'],
  ];
  return (
    <div className="map-picker">
      <div className="chip-row" role="tablist" aria-label="Kind of island">
        {cats.map(([c, label]) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={cat === c}
            className={cat === c ? 'on' : ''}
            onClick={() => {
              setCat(c);
              if (c === 'code' && !useCode) {
                setPicked(null);
                onUseCode(true);
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {cat === 'random' && (
        <div className="map-grid">
          {RANDOM_KINDS.map((m) => (
            <MapCard
              key={m.kind}
              name={m.name}
              blurb={m.blurb}
              cells={m.cells}
              on={!useCode && kind === m.kind}
              onPick={() => pickKind(m.kind)}
            />
          ))}
        </div>
      )}
      {cat === 'shelf' && (
        <div className="map-grid">
          {SHELF.map((m) => {
            const [lo, hi] = m.players;
            const fits = players >= lo && players <= hi;
            return (
              <MapCard
                key={m.id}
                name={m.name}
                blurb={m.blurb}
                meta={fits ? `${lo}-${hi} players` : `Made for ${lo}-${hi} players`}
                warn={!fits}
                cells={shelfShape(m.rows).map((h) => ({ q: h.q, r: h.r }))}
                on={!useCode && kind === `shelf:${m.id}`}
                onPick={() => pickKind(`shelf:${m.id}`)}
              />
            );
          })}
        </div>
      )}
      {cat === 'mine' && (
        <div className="map-grid">
          {mine.map((m) => (
            <MapCard
              key={m.id}
              name={m.draft.name || 'My island'}
              blurb={`${m.draft.tiles.length} tiles, made in your workshop.`}
              cells={draftCells(m.draft.tiles)}
              on={useCode && picked === `mine:${m.id}`}
              onPick={() => {
                const dealt = finishDraft(m.draft, `pick-${Date.now()}`).map;
                pickDealt(`mine:${m.id}`, dealt ? encodeMap(dealt) : null);
              }}
            />
          ))}
        </div>
      )}
      {cat === 'players' && (
        <div className="map-grid">
          {shelf.map((m) => (
            <MapCard
              key={m.id}
              name={m.name}
              blurb={`By ${m.author}. ${m.tiles} tiles.`}
              meta={`${m.likes} like${m.likes === 1 ? '' : 's'}`}
              cells={draftCells(m.draft.tiles)}
              on={useCode && picked === `pub:${m.id}`}
              onPick={() => pickDealt(`pub:${m.id}`, dealCode(m.draft, `pick-${m.id}`))}
            />
          ))}
        </div>
      )}
      {cat === 'code' && (
        <label className="board-code-field">
          Board code{' '}
          <input
            value={code}
            spellCheck={false}
            autoCapitalize="characters"
            placeholder="e.g. 1A2B3-C4D5E-..."
            aria-invalid={read.bad}
            onChange={(e) => {
              setPicked(null);
              onUseCode(true);
              onCode(e.target.value);
            }}
          />
          <small className={read.bad ? 'bad' : read.map ? 'good' : ''}>{read.note}</small>
        </label>
      )}
      {useCode && read.map && <FairnessBadge map={read.map} players={players} />}
    </div>
  );
}

/** Island type (biome) and size as two compact rows; the type's line sits in its own box, not loose text. */
export function IslandLook({
  biome,
  size,
  onBiome,
  onSize,
}: {
  biome: BiomeId;
  size: IslandChoice;
  onBiome: (b: BiomeId) => void;
  onSize: (s: IslandChoice) => void;
}) {
  return (
    <div className="island-look">
      <label>
        Island type{' '}
        <Select value={biome} onChange={(e) => onBiome(e.target.value as BiomeId)}>
          {BIOME_IDS.map((id) => (
            <option key={id} value={id}>
              {BIOMES[id].name}
            </option>
          ))}
        </Select>
      </label>
      <p className="setup-note">{BIOMES[biome].blurb}</p>
      <label title="The large island has 30 tiles instead of 19: more room to expand, longer games">
        Island size{' '}
        <Select value={size} onChange={(e) => onSize(e.target.value as IslandChoice)}>
          <option value="auto">Automatic (large for 5-6 players)</option>
          <option value="standard">Standard (19 tiles)</option>
          <option value="large">Large (30 tiles)</option>
        </Select>
      </label>
    </div>
  );
}
