/** 2D SVG board (the M3 view, kept later as the debug view). Reads only the PlayerView. */
import { useMemo } from 'react';
import { hexToPixel, pips, type Board as BoardData, type PlayerView } from '@webtan/engine';
import { RESOURCE_ICON, THEME, playerColor, portLabel } from './theme';

const R = 60;

interface Geometry {
  hex: { x: number; y: number }[];
  vertex: { x: number; y: number }[];
  edge: { x1: number; y1: number; x2: number; y2: number; mx: number; my: number }[];
  port: { x: number; y: number; label: string; v: { x: number; y: number }[] }[];
  box: { x: number; y: number; w: number; h: number };
}

function geometry(board: BoardData): Geometry {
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
      x: m.mx + (s.x - m.mx) * 0.55,
      y: m.my + (s.y - m.my) * 0.55,
      label: portLabel(p.type),
      v: p.vertices.map((v) => vertex[v]!),
    };
  });
  const xs = [...hex.map((h) => h.x), ...port.map((p) => p.x)];
  const ys = [...hex.map((h) => h.y), ...port.map((p) => p.y)];
  const pad = R * 1.5;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad;
  return {
    hex,
    vertex,
    edge,
    port,
    box: { x: minX, y: minY, w: Math.max(...xs) + pad - minX, h: Math.max(...ys) + pad - minY },
  };
}

function hexPoints(cx: number, cy: number, r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
  }).join(' ');
}

export interface BoardTargets {
  vertices?: number[];
  edges?: number[];
  hexes?: number[];
  /** Players whose buildings should be marked (steal choice). */
  victims?: number[];
}

interface Props {
  view: PlayerView;
  targets: BoardTargets;
  activeColor: string;
  onVertex?: (v: number) => void;
  onEdge?: (e: number) => void;
  onHex?: (h: number) => void;
  onVictim?: (p: number) => void;
}

export function Board({ view, targets, activeColor, onVertex, onEdge, onHex, onVictim }: Props) {
  const g = useMemo(() => geometry(view.board), [view.board]);
  const tv = new Set(targets.vertices ?? []);
  const te = new Set(targets.edges ?? []);
  const th = new Set(targets.hexes ?? []);
  const victims = new Set(targets.victims ?? []);
  const lastRoll = view.turn.dice ? view.turn.dice[0] + view.turn.dice[1] : null;

  return (
    <svg
      className="board"
      viewBox={`${g.box.x} ${g.box.y} ${g.box.w} ${g.box.h}`}
      role="img"
      aria-label="Game board"
    >
      <defs>
        <radialGradient id="sea" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor={THEME.oceanShallow} />
          <stop offset="100%" stopColor={THEME.oceanDeep} />
        </radialGradient>
      </defs>
      <rect x={g.box.x} y={g.box.y} width={g.box.w} height={g.box.h} fill="url(#sea)" rx={24} />

      {/* sand rim */}
      {g.hex.map((p, h) => (
        <polygon key={`sand${h}`} points={hexPoints(p.x, p.y, R * 1.12)} fill={THEME.sand} />
      ))}

      {/* ports */}
      {g.port.map((p, i) => (
        <g key={`port${i}`} className="port">
          {p.v.map((v, k) => (
            <line
              key={k}
              x1={p.x}
              y1={p.y}
              x2={v.x}
              y2={v.y}
              stroke="#8a6a44"
              strokeWidth={5}
              strokeLinecap="round"
            />
          ))}
          <circle cx={p.x} cy={p.y} r={19} fill="#f8f1dc" stroke="#8a6a44" strokeWidth={2} />
          <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={13} fontWeight={700} fill={THEME.ink}>
            {p.label}
          </text>
        </g>
      ))}

      {/* tiles + tokens */}
      {view.board.hexes.map((hex, h) => {
        const p = g.hex[h]!;
        const hot = lastRoll !== null && hex.number === lastRoll && view.robberHex !== h;
        return (
          <g key={`hex${h}`}>
            <polygon
              points={hexPoints(p.x, p.y, R * 0.97)}
              fill={THEME.terrain[hex.terrain]}
              stroke={hot ? THEME.highlight : '#00000033'}
              strokeWidth={hot ? 5 : 2}
            />
            {hex.resource && (
              <text x={p.x} y={p.y - 26} textAnchor="middle" fontSize={18} opacity={0.85}>
                {RESOURCE_ICON[hex.resource]}
              </text>
            )}
            {hex.number !== null && (
              <g>
                <circle cx={p.x} cy={p.y + 4} r={19} fill={THEME.tokenCream} stroke="#00000044" />
                <text
                  x={p.x}
                  y={p.y + 9}
                  textAnchor="middle"
                  fontSize={12 + pips(hex.number) * 1.6}
                  fontWeight={700}
                  fill={pips(hex.number) === 5 ? THEME.tokenRed : THEME.ink}
                >
                  {hex.number}
                </text>
                <text
                  x={p.x}
                  y={p.y + 19}
                  textAnchor="middle"
                  fontSize={8}
                  fill={pips(hex.number) === 5 ? THEME.tokenRed : THEME.ink}
                >
                  {'•'.repeat(pips(hex.number))}
                </text>
              </g>
            )}
            {view.robberHex === h && (
              <g className="robber">
                <ellipse cx={p.x + 26} cy={p.y + 22} rx={11} ry={5} fill="#0005" />
                <path
                  d={`M ${p.x + 18} ${p.y + 22} Q ${p.x + 26} ${p.y - 14} ${p.x + 34} ${p.y + 22} Z`}
                  fill="#2b2b33"
                  stroke="#ddd"
                  strokeWidth={1.5}
                />
                <circle cx={p.x + 26} cy={p.y - 2} r={6} fill="#2b2b33" stroke="#ddd" strokeWidth={1.5} />
              </g>
            )}
            {th.has(h) && (
              <polygon
                className="target"
                points={hexPoints(p.x, p.y, R * 0.9)}
                fill={`${THEME.highlight}55`}
                stroke={THEME.highlight}
                strokeWidth={4}
                onClick={() => onHex?.(h)}
              />
            )}
          </g>
        );
      })}

      {/* roads */}
      {view.edges.map((owner, e) => {
        if (owner === null) return null;
        const s = g.edge[e]!;
        const k = 0.16;
        const x1 = s.x1 + (s.x2 - s.x1) * k;
        const y1 = s.y1 + (s.y2 - s.y1) * k;
        const x2 = s.x2 - (s.x2 - s.x1) * k;
        const y2 = s.y2 - (s.y2 - s.y1) * k;
        return (
          <g key={`road${e}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2a1d12" strokeWidth={11} strokeLinecap="round" />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={playerColor(owner)}
              strokeWidth={7}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* edge targets */}
      {[...te].map((e) => {
        const s = g.edge[e]!;
        return (
          <g key={`et${e}`} className="target" onClick={() => onEdge?.(e)}>
            <line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="transparent" strokeWidth={22} />
            <line
              className="pulse"
              x1={s.x1 + (s.x2 - s.x1) * 0.2}
              y1={s.y1 + (s.y2 - s.y1) * 0.2}
              x2={s.x2 - (s.x2 - s.x1) * 0.2}
              y2={s.y2 - (s.y2 - s.y1) * 0.2}
              stroke={THEME.highlight}
              strokeWidth={11}
              strokeLinecap="round"
            />
            <line
              x1={s.x1 + (s.x2 - s.x1) * 0.2}
              y1={s.y1 + (s.y2 - s.y1) * 0.2}
              x2={s.x2 - (s.x2 - s.x1) * 0.2}
              y2={s.y2 - (s.y2 - s.y1) * 0.2}
              stroke={activeColor}
              strokeWidth={6}
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* buildings */}
      {view.vertices.map((b, v) => {
        if (!b) return null;
        const p = g.vertex[v]!;
        const fill = playerColor(b.owner);
        const marked = victims.has(b.owner);
        const shape =
          b.kind === 'settlement' ? (
            <path
              d={`M ${p.x - 10} ${p.y + 9} V ${p.y - 3} L ${p.x} ${p.y - 13} L ${p.x + 10} ${p.y - 3} V ${p.y + 9} Z`}
              fill={fill}
              stroke="#2a1d12"
              strokeWidth={2.5}
            />
          ) : (
            <path
              d={`M ${p.x - 15} ${p.y + 11} V ${p.y - 4} L ${p.x - 7} ${p.y - 11} L ${p.x + 1} ${p.y - 4} V ${p.y - 2} H ${p.x + 15} V ${p.y + 11} Z`}
              fill={fill}
              stroke="#2a1d12"
              strokeWidth={2.5}
            />
          );
        return (
          <g
            key={`b${v}`}
            className={marked ? 'target' : undefined}
            onClick={marked ? () => onVictim?.(b.owner) : undefined}
          >
            {marked && (
              <circle
                cx={p.x}
                cy={p.y}
                r={20}
                fill="none"
                stroke={THEME.highlight}
                strokeWidth={4}
                className="pulse"
              />
            )}
            {shape}
          </g>
        );
      })}

      {/* vertex targets */}
      {[...tv].map((v) => {
        const p = g.vertex[v]!;
        return (
          <g key={`vt${v}`} className="target" onClick={() => onVertex?.(v)}>
            <circle cx={p.x} cy={p.y} r={16} fill="transparent" />
            <circle
              className="pulse"
              cx={p.x}
              cy={p.y}
              r={10}
              fill={activeColor}
              fillOpacity={0.55}
              stroke="#fff"
              strokeWidth={2}
            />
          </g>
        );
      })}
    </svg>
  );
}
