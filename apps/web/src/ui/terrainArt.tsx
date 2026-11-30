/**
 * Procedural scenery per terrain (our own art, ART_DIRECTION.md): trees, clay hills, sheep, wheat rows, peaks,
 * dunes. Placement is deterministic per hex so the board never "shimmers" between renders.
 */
import type { ReactElement } from 'react';
import type { Terrain } from '@webtan/engine';

const INK = '#2a1d12';

/** Small deterministic PRNG for decoration only (not game logic). */
function rand(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

/** Spots around the hex, avoiding the number token in the middle. */
function spots(
  seed: number,
  n: number,
  r: number,
  minR = 0.42,
  maxR = 0.78,
): { x: number; y: number; s: number }[] {
  const rnd = rand(seed);
  const out: { x: number; y: number; s: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.6;
    const d = r * (minR + rnd() * (maxR - minR));
    out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.92, s: 0.8 + rnd() * 0.45 });
  }
  return out.sort((a, b) => a.y - b.y); // back to front
}

function pine(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={9} rx={7} ry={2.2} fill="#0003" />
      <rect x={-1.3} y={4} width={2.6} height={5} fill="#5b3a20" />
      <path d="M 0 -14 L 8 2 H -8 Z" fill="#2f6b3a" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M 0 -8 L 9 6 H -9 Z" fill="#285c32" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M 0 -14 L -3 -7 L 0 -8 Z" fill="#4f8f55" />
    </g>
  );
}

function clayHill(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M -13 6 Q -6 -10 2 -6 Q 9 -12 14 6 Z" fill="#b25a35" stroke={INK} strokeWidth={0.9} />
      <path d="M -6 -3 Q -2 -8 2 -5" fill="none" stroke="#d98a62" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

function brickStack(x: number, y: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y})`}>
      <rect x={-7} y={-1} width={6} height={3.2} fill="#c4683f" stroke={INK} strokeWidth={0.6} />
      <rect x={0} y={-1} width={6} height={3.2} fill="#c4683f" stroke={INK} strokeWidth={0.6} />
      <rect x={-3.5} y={-4.2} width={6} height={3.2} fill="#d47a50" stroke={INK} strokeWidth={0.6} />
    </g>
  );
}

function sheep(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s * 0.85})`}>
      <ellipse cx={0} cy={6} rx={7} ry={1.8} fill="#0003" />
      <path d="M -3 3 v 3 M 3 3 v 3" stroke={INK} strokeWidth={1.4} />
      <ellipse cx={0} cy={0} rx={6} ry={4.5} fill="#f6f1e4" stroke={INK} strokeWidth={0.8} />
      <circle cx={-6} cy={-1.5} r={2.4} fill="#3d332b" />
    </g>
  );
}

function tuft(x: number, y: number, k: number) {
  return (
    <path
      key={k}
      d={`M ${x - 3} ${y} q 1 -4 2 0 q 1 -5 2 0 q 1 -4 2 0`}
      fill="none"
      stroke="#5f9a3a"
      strokeWidth={1.1}
    />
  );
}

function peak(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        d="M -14 8 L -2 -14 L 12 8 Z"
        fill="#7d838c"
        stroke={INK}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
      <path d="M -2 -14 L 12 8 H 2 Z" fill="#62676f" />
      <path
        d="M -2 -14 L -6.5 -6 L -3 -7.5 L 0 -5 L 2.5 -8 Z"
        fill="#f4f6f8"
        stroke={INK}
        strokeWidth={0.6}
        strokeLinejoin="round"
      />
    </g>
  );
}

function wheatRow(y: number, w: number, k: number) {
  const n = Math.max(3, Math.floor(w / 7));
  return (
    <g key={k}>
      <path d={`M ${-w / 2} ${y} H ${w / 2}`} stroke="#c99a2e" strokeWidth={2.4} strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => {
        const x = -w / 2 + (i + 0.5) * (w / n);
        return (
          <path
            key={i}
            d={`M ${x} ${y} l -1.5 -5 M ${x} ${y} l 1.5 -5 M ${x} ${y} v -6`}
            stroke="#f0cf6a"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

function dune(x: number, y: number, s: number, k: number) {
  return (
    <path
      key={k}
      d={`M ${x - 14 * s} ${y} Q ${x - 3 * s} ${y - 9 * s} ${x + 14 * s} ${y}`}
      fill="#d8c48f"
      stroke="#b9a46c"
      strokeWidth={1}
    />
  );
}

function cactus(x: number, y: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y})`}>
      <path
        d="M 0 6 V -8 M 0 -1 h -4 v -4 M 0 1 h 4 v -5"
        fill="none"
        stroke="#3f7a3d"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Ground colours: [base, light rim, dark rim]. */
export const GROUND: Record<Terrain, [string, string, string]> = {
  forest: ['#3f7d45', '#5a9a5c', '#2a5a30'],
  hills: ['#c97a4c', '#dd9a6c', '#9e5634'],
  pasture: ['#93c65a', '#b2db7c', '#6fa23e'],
  fields: ['#e3be52', '#f2d77e', '#b8902e'],
  mountains: ['#9aa0a8', '#b9bec5', '#6f747c'],
  desert: ['#e6d6a4', '#f3e8c4', '#c9b57c'],
};

export function TerrainArt({
  terrain,
  seed,
  r,
}: {
  terrain: Terrain;
  seed: number;
  r: number;
}): ReactElement {
  switch (terrain) {
    case 'forest':
      return <g>{spots(seed, 9, r, 0.4, 0.8).map((p, i) => pine(p.x, p.y, p.s * 1.05, i))}</g>;
    case 'hills':
      return (
        <g>
          {spots(seed, 5, r, 0.45, 0.75).map((p, i) => clayHill(p.x, p.y, p.s, i))}
          {brickStack(r * 0.5, r * 0.45, 99)}
        </g>
      );
    case 'pasture': {
      const rnd = rand(seed + 7);
      return (
        <g>
          {Array.from({ length: 10 }, (_, i) => {
            const a = rnd() * Math.PI * 2;
            const d = r * (0.35 + rnd() * 0.45);
            return tuft(Math.cos(a) * d, Math.sin(a) * d, i);
          })}
          {spots(seed, 4, r, 0.45, 0.72).map((p, i) => sheep(p.x, p.y, p.s, 100 + i))}
        </g>
      );
    }
    case 'fields':
      return (
        <g>
          {[-0.62, -0.42, 0.42, 0.62].map((f, i) => wheatRow(r * f, r * (1.35 - Math.abs(f) * 0.9), i))}
          {[-0.22, 0.22].map((f, i) => (
            <g key={`s${i}`}>{wheatRow(r * f, r * 0.32, 10 + i)}</g>
          ))}
        </g>
      );
    case 'mountains':
      return <g>{spots(seed, 5, r, 0.45, 0.72).map((p, i) => peak(p.x, p.y, p.s, i))}</g>;
    case 'desert':
      return (
        <g>
          {spots(seed, 6, r, 0.3, 0.78).map((p, i) => dune(p.x, p.y, p.s, i))}
          {cactus(-r * 0.45, -r * 0.2, 50)}
          {cactus(r * 0.4, r * 0.35, 51)}
        </g>
      );
  }
}
