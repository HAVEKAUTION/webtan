/** The board (SVG). Reads only the PlayerView; clickable spots come from the engine's LegalSummary. */
import { memo, useEffect, useMemo, useRef } from 'react';
import {
  hexToPixel,
  pips,
  type Board as BoardData,
  type PlayerView,
  type PortType,
  type Terrain,
} from '@webtan/engine';
import { ResourceIcon } from './icons';
import { setHexLocator } from './flights';
import { GROUND, TerrainArt } from './terrainArt';
import { groundLayout, groundUrl } from './groundPaint';
import { THEME, playerColor } from './theme';
import { asButton, edgeLabel, hexLabel, vertexLabel } from './spotLabel';

export const HEX_R = 60;
const R = HEX_R;
const INK = '#2a1d12';

export interface Geometry {
  hex: { x: number; y: number }[];
  vertex: { x: number; y: number }[];
  edge: { x1: number; y1: number; x2: number; y2: number; mx: number; my: number }[];
  port: { x: number; y: number; type: PortType; v: { x: number; y: number }[] }[];
  /** Open-water spots for animated wave crests. */
  waves: { x: number; y: number }[];
  box: { x: number; y: number; w: number; h: number };
}

export function geometry(board: BoardData): Geometry {
  const topo = board.topology;
  const hex = topo.hexCoords.map((h) => hexToPixel(h, R));
  const vertex = topo.vertexHexCoords.map((hs) => {
    const ps = hs.map((h) => hexToPixel(h, R));
    return { x: (ps[0]!.x + ps[1]!.x + ps[2]!.x) / 3, y: (ps[0]!.y + ps[1]!.y + ps[2]!.y) / 3 };
  });
  const edge = topo.edgeVertices.map(([a, b]) => {
    const p = vertex[a]!;
    const q = vertex[b]!;
    return { x1: p.x, y1: p.y, x2: q.x, y2: q.y, mx: (p.x + q.x) / 2, my: (p.y + q.y) / 2 };
  });
  const landKeys = new Set(topo.hexCoords.map((h) => `${h.q},${h.r}`));
  const port = board.ports.map((p) => {
    const [a, b] = topo.edgeHexCoords[p.edge]!;
    const sea = landKeys.has(`${a.q},${a.r}`) ? b : a;
    const s = hexToPixel(sea, R);
    const m = edge[p.edge]!;
    return {
      x: m.mx + (s.x - m.mx) * 0.62,
      y: m.my + (s.y - m.my) * 0.62,
      type: p.type,
      v: p.vertices.map((v) => vertex[v]!),
    };
  });
  // Open-water spots for animated wave crests: around each tile, far enough from all land.
  const waves: { x: number; y: number }[] = [];
  const seen = new Set<string>();
  for (const c of hex) {
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i + 0.35;
      const w = { x: c.x + Math.cos(ang) * R * 1.75, y: c.y + Math.sin(ang) * R * 1.75 };
      const k = Math.round(w.x / 20) + ',' + Math.round(w.y / 20);
      if (seen.has(k) || hex.some((o) => Math.hypot(o.x - w.x, o.y - w.y) < R * 1.5)) continue;
      seen.add(k);
      waves.push(w);
    }
  }
  const xs = hex.map((h) => h.x);
  const ys = hex.map((h) => h.y);
  const pad = R * 2.15;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return {
    hex,
    vertex,
    edge,
    port,
    waves,
    // extra room on top: the banners and status line sit over the top of the board
    box: {
      x: minX,
      y: minY - (Math.max(...ys) + pad - minY) * 0.12,
      w: Math.max(...xs) + pad - minX,
      h: (Math.max(...ys) + pad - minY) * 1.12,
    },
  };
}

/** Where the painted ground put its feature, in px from the tile centre. */
function featureAt(terrain: Terrain, h: number, r: number) {
  const l = groundLayout(terrain, h);
  return { x: l.fx * r, y: l.fy * r };
}

function hexPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

export interface BoardTargets {
  vertices?: number[];
  /** Corners ruled out by the distance rule, marked with a cross while tips are on (never clickable targets). */
  blocked?: number[];
  edges?: number[];
  hexes?: number[];
  /** Buildings that can be robbed (vertex ids); clicking one picks its owner. */
  victimVertices?: number[];
}

/** A piece the player has picked but not yet confirmed (owner: confirm every build). */
export interface Ghost {
  kind: 'road' | 'settlement' | 'city';
  id: number;
}

interface Props {
  view: PlayerView;
  targets: BoardTargets;
  activeColor: string;
  onVertex?: (v: number) => void;
  onEdge?: (e: number) => void;
  onHex?: (h: number) => void;
  onVictim?: (p: number) => void;
  /** A click on a corner or edge that is not a target, so the game can say why (build feedback). */
  onMiss?: (spot: { kind: 'vertex' | 'edge'; id: number }) => void;
  ghost?: Ghost | null;
}

/** Static layers (sea, beach, tiles, tokens, ports): only re-rendered when the board itself changes. */
const Island = memo(function Island({ board, g }: { board: BoardData; g: Geometry }) {
  return (
    <g>
      <defs>
        <radialGradient id="sea" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor={THEME.oceanShallow} />
          <stop offset="100%" stopColor={THEME.oceanDeep} />
        </radialGradient>
        {Object.entries(GROUND).map(([t, [base, light, dark]]) => (
          <radialGradient key={t} id={`ground-${t}`} cx="45%" cy="40%" r="70%">
            <stop offset="0%" stopColor={light} />
            <stop offset="60%" stopColor={base} />
            <stop offset="100%" stopColor={dark} />
          </radialGradient>
        ))}
        <radialGradient id="token" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="100%" stopColor="#e6d7b0" />
        </radialGradient>
        {g.hex.map((p, h) => (
          <clipPath key={h} id={`hexclip-${h}`}>
            <polygon points={hexPoints(p.x, p.y, R * 0.97)} />
          </clipPath>
        ))}
      </defs>

      {/* sea: deep water, a shallow band and a sand beach that follow the island's shape */}
      {g.hex.map((p, h) => (
        <circle
          key={`deep${h}`}
          cx={p.x}
          cy={p.y}
          r={R * 2.05}
          fill={THEME.oceanDeep}
          stroke="#163f4c"
          strokeWidth={6}
        />
      ))}
      {g.hex.map((p, h) => (
        <circle key={`deep2${h}`} cx={p.x} cy={p.y} r={R * 2.02} fill={THEME.oceanDeep} />
      ))}
      <g className="sea-swell">
        {g.hex.map((p, h) => (
          <circle key={`sh${h}`} cx={p.x} cy={p.y} r={R * 1.6} fill={THEME.oceanShallow} opacity={0.55} />
        ))}
      </g>
      {/* moving foam around the coast and little wave crests in open water (CSS animated, see table.css) */}
      {g.hex.map((p, h) => (
        <circle
          key={`foam${h}`}
          className="foam"
          cx={p.x}
          cy={p.y}
          r={R * 1.3}
          fill="none"
          stroke="#e8f6f4"
          strokeWidth={2}
          strokeDasharray="5 13"
          opacity={0.45}
          style={{ animationDelay: `${-(h % 7) * 0.9}s` }}
        />
      ))}
      {g.waves.map((w, i) => (
        <path
          key={`wave${i}`}
          className="wave"
          d={`M ${w.x - 8} ${w.y} q 4 -4 8 0 t 8 0`}
          fill="none"
          stroke="#cfeeea"
          strokeWidth={1.8}
          strokeLinecap="round"
          style={{ animationDelay: `${-((i * 1.7) % 6)}s` }}
        />
      ))}
      {g.hex.map((p, h) => (
        <polygon
          key={`sand${h}`}
          points={hexPoints(p.x, p.y, R * 1.16)}
          fill={THEME.sand}
          stroke="#d9c58e"
          strokeWidth={2}
        />
      ))}

      {/* ports: a wooden pier to each of the two corners, and a badge */}
      {g.port.map((p, i) => (
        <g key={`port${i}`}>
          {p.v.map((v, k) => {
            const x = v.x + (p.x - v.x) * 0.25;
            const y = v.y + (p.y - v.y) * 0.25;
            return (
              <g key={k}>
                <line
                  x1={x}
                  y1={y}
                  x2={p.x}
                  y2={p.y}
                  stroke="#5b3a20"
                  strokeWidth={7}
                  strokeLinecap="round"
                />
                <line
                  x1={x}
                  y1={y}
                  x2={p.x}
                  y2={p.y}
                  stroke="#a77a4c"
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeDasharray="5 3"
                />
              </g>
            );
          })}
          <circle cx={p.x} cy={p.y} r={22} fill="#f8f1dc" stroke={INK} strokeWidth={2.2} />
          <circle cx={p.x} cy={p.y} r={18.5} fill="none" stroke="#c4a56a" strokeWidth={1.4} />
          {p.type === 'any' ? (
            <text
              x={p.x}
              y={p.y + 6}
              textAnchor="middle"
              fontSize={16}
              fontWeight={700}
              fill={INK}
              fontFamily="Fraunces, Georgia, serif"
            >
              3:1
            </text>
          ) : (
            <>
              <ResourceIcon resource={p.type} size={24} x={p.x - 12} y={p.y - 17} />
              <text
                x={p.x}
                y={p.y + 15}
                textAnchor="middle"
                fontSize={10}
                fontWeight={700}
                fill={INK}
                fontFamily="Fraunces, Georgia, serif"
              >
                2:1
              </text>
            </>
          )}
        </g>
      ))}

      {/* tiles */}
      {board.hexes.map((hex, h) => {
        const p = g.hex[h]!;
        return (
          <g key={`hex${h}`} data-hex={h}>
            <polygon points={hexPoints(p.x, p.y, R * 0.97)} fill={`url(#ground-${hex.terrain})`} />
            <g clipPath={`url(#hexclip-${h})`}>
              {/* the same painted landscape as the 3D board (groundPaint.ts) */}
              <image href={groundUrl(hex.terrain, h)} x={p.x - R} y={p.y - R} width={2 * R} height={2 * R} />
              <g transform={`translate(${p.x} ${p.y})`}>
                <TerrainArt
                  terrain={hex.terrain}
                  seed={h * 31 + 7}
                  r={R}
                  feature={featureAt(hex.terrain, h, R)}
                />
              </g>
            </g>
            <polygon
              points={hexPoints(p.x, p.y, R * 0.97)}
              fill="none"
              stroke="#00000040"
              strokeWidth={2.5}
            />
            <polygon points={hexPoints(p.x, p.y, R * 0.9)} fill="none" stroke="#ffffff22" strokeWidth={2} />
          </g>
        );
      })}

      {/* number tokens */}
      {board.hexes.map((hex, h) => {
        if (hex.number === null) return null;
        const p = g.hex[h]!;
        const n = pips(hex.number);
        const ink = n === 5 ? THEME.tokenRed : INK;
        return (
          <g key={`tok${h}`}>
            <ellipse cx={p.x + 1.5} cy={p.y + 4} rx={19} ry={18} fill="#0005" />
            <circle cx={p.x} cy={p.y} r={19} fill="url(#token)" stroke="#8a6a44" strokeWidth={1.6} />
            <text
              x={p.x}
              y={p.y + 5}
              textAnchor="middle"
              fontSize={14 + n * 1.5}
              fontWeight={700}
              fill={ink}
              fontFamily="Fraunces, Georgia, serif"
            >
              {hex.number}
            </text>
            {Array.from({ length: n }, (_, k) => (
              <circle key={k} cx={p.x + (k - (n - 1) / 2) * 4} cy={p.y + 12.5} r={1.4} fill={ink} />
            ))}
          </g>
        );
      })}
    </g>
  );
});

function Settlement({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={1} cy={11} rx={13} ry={4} fill="#0006" />
      <path
        d="M -10 10 V -2 L 0 -12 L 10 -2 V 10 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 0 -12 L 10 -2 V 10 H 2 V -4 Z" fill="#00000026" />
      <path
        d="M -12 0 L 0 -13 L 12 0"
        fill="none"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x={-3} y={2} width={6} height={8} fill={INK} opacity={0.75} />
    </g>
  );
}

function City({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={1} cy={13} rx={19} ry={5} fill="#0006" />
      <path
        d="M -16 12 V -6 L -7 -15 L 2 -6 V -1 H 16 V 12 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 2 -1 H 16 V 12 H 2 Z" fill="#00000026" />
      <path
        d="M -18 -4 L -7 -16 L 4 -4"
        fill="none"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x={-10} y={3} width={6} height={9} fill={INK} opacity={0.75} />
      <rect x={6} y={3} width={4} height={4} fill="#fff6c8" stroke={INK} strokeWidth={1} />
    </g>
  );
}

function Robber({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={2} cy={20} rx={13} ry={5} fill="#0007" />
      <path
        d="M -11 20 C -11 4 -7 -2 0 -2 C 7 -2 11 4 11 20 Z"
        fill="#2b2b33"
        stroke="#c9c3b5"
        strokeWidth={1.6}
      />
      <circle cx={0} cy={-9} r={8} fill="#2b2b33" stroke="#c9c3b5" strokeWidth={1.6} />
      <path
        d="M -4 -12 C -2 -16 3 -15 4 -12"
        fill="none"
        stroke="#ffffff40"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </g>
  );
}

export function Board({
  view,
  targets,
  activeColor,
  onVertex,
  onEdge,
  onHex,
  onVictim,
  onMiss,
  ghost,
}: Props) {
  const g = useMemo(() => geometry(view.board), [view.board]);
  const svg = useRef<SVGSVGElement>(null);
  // Tell the flying resource cards where each tile is on screen (ui/flights.tsx).
  useEffect(
    () =>
      setHexLocator((h) => {
        const el = svg.current;
        const c = g.hex[h];
        const m = el?.getScreenCTM();
        if (!el || !c || !m) return null;
        const p = new DOMPoint(c.x, c.y).matrixTransform(m);
        return { x: p.x, y: p.y };
      }),
    [g],
  );
  const victims = new Set(targets.victimVertices ?? []);
  const lastRoll = view.turn.dice ? view.turn.dice[0] + view.turn.dice[1] : null;

  return (
    <svg
      ref={svg}
      className="board"
      viewBox={`${g.box.x} ${g.box.y} ${g.box.w} ${g.box.h}`}
      role="img"
      aria-label="Game board"
    >
      <Island board={view.board} g={g} />

      {/* the hexes that just produced glow */}
      {lastRoll !== null &&
        view.board.hexes.map((hex, h) =>
          hex.number === lastRoll && view.robberHex !== h ? (
            <polygon
              key={`hot${h}`}
              className="produce"
              points={hexPoints(g.hex[h]!.x, g.hex[h]!.y, R * 0.93)}
              fill="none"
              stroke={THEME.highlight}
              strokeWidth={5}
            />
          ) : null,
        )}

      {/* roads */}
      {view.edges.map((owner, e) => {
        if (owner === null) return null;
        const s = g.edge[e]!;
        const k = 0.17;
        const x1 = s.x1 + (s.x2 - s.x1) * k;
        const y1 = s.y1 + (s.y2 - s.y1) * k;
        const x2 = s.x2 - (s.x2 - s.x1) * k;
        const y2 = s.y2 - (s.y2 - s.y1) * k;
        return (
          <g key={`road${e}`} className="drop-in">
            <line
              x1={x1 + 1.5}
              y1={y1 + 3}
              x2={x2 + 1.5}
              y2={y2 + 3}
              stroke="#0005"
              strokeWidth={10}
              strokeLinecap="round"
            />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={11} strokeLinecap="round" />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={playerColor(owner)}
              strokeWidth={7}
              strokeLinecap="round"
            />
            <line
              x1={x1}
              y1={y1 - 1.5}
              x2={x2}
              y2={y2 - 1.5}
              stroke="#ffffff40"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {view.robberHex !== null && (
        <Robber x={g.hex[view.robberHex]!.x + 24} y={g.hex[view.robberHex]!.y - 6} />
      )}

      {/* hex targets (robber) */}
      {(targets.hexes ?? []).map((h) => (
        <polygon
          key={`ht${h}`}
          className="target pulse"
          points={hexPoints(g.hex[h]!.x, g.hex[h]!.y, R * 0.9)}
          fill={`${THEME.highlight}40`}
          stroke={THEME.highlight}
          strokeWidth={5}
          onClick={() => onHex?.(h)}
          {...asButton(hexLabel(view, h), () => onHex?.(h))}
        />
      ))}

      {/* invisible spots under the targets: clicking one that is not a target asks the game why */}
      {onMiss && (
        <g className="miss-spots">
          {g.edge.map((s, e) => (
            <line
              key={`me${e}`}
              x1={s.x1}
              y1={s.y1}
              x2={s.x2}
              y2={s.y2}
              stroke="transparent"
              strokeWidth={16}
              onClick={() => onMiss({ kind: 'edge', id: e })}
            />
          ))}
          {g.vertex.map((p, v) => (
            <circle
              key={`mv${v}`}
              cx={p.x}
              cy={p.y}
              r={14}
              fill="transparent"
              onClick={() => onMiss({ kind: 'vertex', id: v })}
            />
          ))}
        </g>
      )}

      {/* edge targets */}
      {(targets.edges ?? []).map((e) => {
        const s = g.edge[e]!;
        const seg = {
          x1: s.x1 + (s.x2 - s.x1) * 0.2,
          y1: s.y1 + (s.y2 - s.y1) * 0.2,
          x2: s.x2 - (s.x2 - s.x1) * 0.2,
          y2: s.y2 - (s.y2 - s.y1) * 0.2,
        };
        return (
          <g
            key={`et${e}`}
            className="target"
            onClick={() => onEdge?.(e)}
            {...asButton(edgeLabel(view, e), () => onEdge?.(e))}
          >
            <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="transparent" strokeWidth={24} />
            {/* a real area under the line: a level road's box is otherwise zero pixels tall, which hid its focus
                ring from keyboard players (and made it count as invisible) */}
            <circle cx={(s.x1 + s.x2) / 2} cy={(s.y1 + s.y2) / 2} r={14} fill="transparent" />
            <line
              {...seg}
              className="pulse"
              stroke={THEME.highlight}
              strokeWidth={12}
              strokeLinecap="round"
            />
            <line {...seg} stroke={activeColor} strokeWidth={6} strokeLinecap="round" />
          </g>
        );
      })}

      {/* buildings */}
      {view.vertices.map((b, v) => {
        if (!b) return null;
        const p = g.vertex[v]!;
        const color = playerColor(b.owner);
        const marked = victims.has(v);
        return (
          <g
            key={`b${v}${b.kind}`}
            className={marked ? 'target drop-in' : 'drop-in'}
            onClick={marked ? () => onVictim?.(b.owner) : undefined}
          >
            {marked && (
              <circle
                cx={p.x}
                cy={p.y}
                r={22}
                fill={`${THEME.highlight}55`}
                stroke={THEME.highlight}
                strokeWidth={4}
                className="pulse"
              />
            )}
            {b.kind === 'settlement' ? (
              <Settlement x={p.x} y={p.y} color={color} />
            ) : (
              <City x={p.x} y={p.y} color={color} />
            )}
          </g>
        );
      })}

      {/* corners you can't build on (tips) */}
      {(targets.blocked ?? []).map((v) => {
        const p = g.vertex[v]!;
        return (
          <g key={`bl${v}`} className="blocked-mark" pointerEvents="none">
            <circle
              cx={p.x}
              cy={p.y}
              r={8}
              fill="#f4ebd0"
              stroke={THEME.blocked}
              strokeWidth={2}
              opacity={0.9}
            />
            <path
              d={`M${p.x - 4} ${p.y - 4} L${p.x + 4} ${p.y + 4} M${p.x + 4} ${p.y - 4} L${p.x - 4} ${p.y + 4}`}
              stroke={THEME.blocked}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* vertex targets */}
      {(targets.vertices ?? []).map((v) => {
        const p = g.vertex[v]!;
        return (
          <g
            key={`vt${v}`}
            className="target"
            onClick={() => onVertex?.(v)}
            {...asButton(vertexLabel(view, v), () => onVertex?.(v))}
          >
            <circle cx={p.x} cy={p.y} r={17} fill="transparent" />
            <circle className="pulse" cx={p.x} cy={p.y} r={11} fill={THEME.highlight} opacity={0.9} />
            <circle cx={p.x} cy={p.y} r={7} fill={activeColor} stroke={INK} strokeWidth={2} />
          </g>
        );
      })}

      {ghost && (
        <g className="ghost" pointerEvents="none">
          {ghost.kind === 'road' ? (
            (() => {
              const s = g.edge[ghost.id]!;
              const k = 0.17;
              return (
                <line
                  x1={s.x1 + (s.x2 - s.x1) * k}
                  y1={s.y1 + (s.y2 - s.y1) * k}
                  x2={s.x2 - (s.x2 - s.x1) * k}
                  y2={s.y2 - (s.y2 - s.y1) * k}
                  stroke={activeColor}
                  strokeWidth={9}
                  strokeLinecap="round"
                />
              );
            })()
          ) : ghost.kind === 'settlement' ? (
            <Settlement x={g.vertex[ghost.id]!.x} y={g.vertex[ghost.id]!.y} color={activeColor} />
          ) : (
            <City x={g.vertex[ghost.id]!.x} y={g.vertex[ghost.id]!.y} color={activeColor} />
          )}
        </g>
      )}
    </svg>
  );
}
