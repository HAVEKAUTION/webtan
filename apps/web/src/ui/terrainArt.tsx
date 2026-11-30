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

// ---------------------------------------------------------------- richer motifs (owner feedback round 2)

/** Speckles of grit/grass so flat ground has texture. */
function speckles(seed: number, r: number, n: number, color: string, k: string) {
  const rnd = rand(seed + 31);
  return (
    <g key={k} opacity={0.5}>
      {Array.from({ length: n }, (_, i) => {
        const a = rnd() * Math.PI * 2;
        const d = r * Math.sqrt(rnd()) * 0.85;
        return (
          <circle key={i} cx={Math.cos(a) * d} cy={Math.sin(a) * d} r={0.6 + rnd() * 0.9} fill={color} />
        );
      })}
    </g>
  );
}

/** A rounded clay mound with exposed strata and a cut face. */
/** One small brick in three-quarter view (front, top, end), as on the Brick card. */
function brick(x: number, y: number, tone: string, key: string) {
  return (
    <g key={key}>
      <path d={`M ${x} ${y} l 2.4 -2 h 7 l -2.4 2 z`} fill="#eb9a70" stroke={INK} strokeWidth={0.5} />
      <path d={`M ${x + 7} ${y} l 2.4 -2 v 3.6 l -2.4 2 z`} fill="#7f341c" stroke={INK} strokeWidth={0.5} />
      <rect x={x} y={y} width={7} height={3.6} fill={tone} stroke={INK} strokeWidth={0.5} />
    </g>
  );
}

/** A wooden pallet stacked with bricks (3 + 2 + 1): the hills tile's clearest "brick" signal. */
function brickPallet(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={1} cy={5.5} rx={14} ry={2.4} fill="#0003" />
      <path d="M -12 4 l 2.4 -2 h 22 l -2.4 2 z" fill="#b08455" stroke={INK} strokeWidth={0.5} />
      <rect x={-12} y={4} width={22} height={2} fill="#8a5a33" stroke={INK} strokeWidth={0.5} />
      {brick(-11, 0.4, '#c45a35', 'a')}
      {brick(-4, 0.4, '#b24c2c', 'b')}
      {brick(3, 0.4, '#cf6640', 'c')}
      {brick(-7.5, -3.2, '#cf6640', 'd')}
      {brick(-0.5, -3.2, '#c45a35', 'e')}
      {brick(-4, -6.8, '#b9502e', 'f')}
    </g>
  );
}

/** A dug clay pit with a spade stuck in the spoil heap. */
function clayPit(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={13} ry={6} fill="#8e4526" stroke={INK} strokeWidth={0.8} />
      <ellipse cx={0.5} cy={3} rx={10} ry={4} fill="#6b2f17" />
      <path d="M -6 3 Q 0 1 6 3" fill="none" stroke="#a8583a" strokeWidth={0.8} />
      <path d="M 10 -1 Q 14 -6 18 -1 Z" fill="#b8603a" stroke={INK} strokeWidth={0.6} />
      <path d="M 14 -3 L 16 -12" stroke="#7a5230" strokeWidth={1.2} strokeLinecap="round" />
      <path d="M 12.6 -2 l 1 -3 l 3 1 l -1 3 z" fill="#9aa0a8" stroke={INK} strokeWidth={0.5} />
    </g>
  );
}

/** A heap of ore nuggets with bright crystals. */
function oreHeap(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={5} rx={11} ry={2.2} fill="#0003" />
      <path
        d="M -10 5 L -7 -1 L -1 -4 L 4 -2 L 2 5 Z"
        fill="#4d545e"
        stroke={INK}
        strokeWidth={0.7}
        strokeLinejoin="round"
      />
      <path
        d="M 0 5 L 3 -1 L 8 -3 L 11 2 L 10 5 Z"
        fill="#3a4048"
        stroke={INK}
        strokeWidth={0.7}
        strokeLinejoin="round"
      />
      <path
        d="M -6 2 l 2 -2 l 2 1 M 4 2 l 2 -2"
        fill="none"
        stroke="#d6e4f0"
        strokeWidth={0.9}
        strokeLinecap="round"
      />
      <path
        d="M -3 -1 l 1.4 -2 l 1.4 2 l -1.4 2 z M 6 0 l 1.2 -1.8 l 1.2 1.8 l -1.2 1.8 z"
        fill="#8fbfe6"
        stroke={INK}
        strokeWidth={0.4}
      />
    </g>
  );
}

function claymound(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={7} rx={14} ry={2.6} fill="#0003" />
      <path d="M -15 7 Q -12 -9 0 -10 Q 12 -9 15 7 Z" fill="#b8603a" stroke={INK} strokeWidth={0.9} />
      <path d="M -2 -10 Q 10 -8 15 7 H 3 Q 6 -2 -2 -10 Z" fill="#9a4b2b" />
      <path
        d="M -12 0 Q 0 -4 12 0 M -13 4 Q 0 0 13 4"
        fill="none"
        stroke="#e09a70"
        strokeWidth={1}
        opacity={0.8}
      />
      <path d="M -8 -6 Q -3 -9 2 -8" fill="none" stroke="#f0b48a" strokeWidth={1.4} strokeLinecap="round" />
    </g>
  );
}

/** A little brick kiln with a chimney and a wisp of smoke. */
function kiln(x: number, y: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={7} rx={10} ry={2.2} fill="#0003" />
      <path d="M -8 7 V -1 Q 0 -9 8 -1 V 7 Z" fill="#c4683f" stroke={INK} strokeWidth={0.9} />
      <path d="M -3 7 V 3 a 3 3 0 0 1 6 0 V 7 Z" fill="#3a1d10" />
      <path d="M -2 1 h 4 M -6 2 h 2 M 4 2 h 2 M -5 -2 h 3 M 2 -2 h 3" stroke="#8e3f22" strokeWidth={0.7} />
      <rect x={3} y={-11} width={3.4} height={8} fill="#a8482a" stroke={INK} strokeWidth={0.8} />
      <path
        d="M 4.7 -12 q -3 -3 0 -6 q 3 -3 0 -6"
        fill="none"
        stroke="#f4ebd0"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.7}
      />
    </g>
  );
}

/** A patchwork plot of grain, light or dark, with furrows. */
function plot(cx: number, cy: number, w: number, h: number, tone: 0 | 1, k: number) {
  const fill = tone ? '#e8c35a' : '#d4a73c';
  const rows = Math.max(3, Math.round(h / 3.4));
  return (
    <g key={k} transform={`translate(${cx} ${cy}) skewX(-18)`}>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={2}
        fill={fill}
        stroke="#9c7a26"
        strokeWidth={0.8}
      />
      {Array.from({ length: rows }, (_, i) => (
        <path
          key={i}
          d={`M ${-w / 2 + 1.5} ${-h / 2 + (i + 0.5) * (h / rows)} H ${w / 2 - 1.5}`}
          stroke={tone ? '#c99a2e' : '#b8892a'}
          strokeWidth={0.9}
        />
      ))}
    </g>
  );
}

/** A bound wheat sheaf. */
function sheaf(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={7} rx={5.5} ry={1.6} fill="#0003" />
      <path
        d="M -4 7 L -1 -1 L -5 -9 M 4 7 L 1 -1 L 5 -9 M 0 7 V -10 M -2 7 L 0 -1 L -2.5 -10 M 2 7 L 0 -1 L 2.5 -10"
        stroke="#c99a2e"
        strokeWidth={1.3}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M -5 -9 l -0.5 -3 M 5 -9 l 0.5 -3 M 0 -10 v -3 M -2.5 -10 l -1 -3 M 2.5 -10 l 1 -3"
        stroke="#f2d77e"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <path d="M -2.4 0.5 h 4.8" stroke="#7d321b" strokeWidth={1.6} strokeLinecap="round" />
    </g>
  );
}

/** A small windmill. */
function windmill(x: number, y: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={9} rx={8} ry={2} fill="#0003" />
      <path d="M -5 9 L -3.5 -6 H 3.5 L 5 9 Z" fill="#f1e6c8" stroke={INK} strokeWidth={0.9} />
      <path
        d="M -4.5 -6 L 0 -11 L 4.5 -6 Z"
        fill="#a8482a"
        stroke={INK}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
      <path d="M -1.2 9 V 5 a 1.2 1.2 0 0 1 2.4 0 V 9 Z" fill="#5a3a22" />
      <g className="mill-sails" style={{ transformOrigin: '0px -6px' }}>
        <path d="M 0 -6 L -9 -15 M 0 -6 L 9 -15 M 0 -6 L 9 3 M 0 -6 L -9 3" stroke={INK} strokeWidth={1} />
        <path
          d="M -2 -8 L -9 -15 L -6.5 -16 Z M 2 -8 L 9 -15 L 10 -12.5 Z M 2 -4 L 9 3 L 6.5 4 Z M -2 -4 L -9 3 L -10 0.5 Z"
          fill="#f4ebd0"
          stroke={INK}
          strokeWidth={0.6}
        />
        <circle cx={0} cy={-6} r={1.2} fill={INK} />
      </g>
    </g>
  );
}

/** A craggy peak: lit face, shadow face, rock seams, snow cap. */
function crag(x: number, y: number, s: number, k: number, snow: boolean) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={9} rx={15} ry={2.5} fill="#0003" />
      <path
        d="M -16 9 L -6 -6 L -2 -14 L 4 -5 L 8 -9 L 15 9 Z"
        fill="#8b9199"
        stroke={INK}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
      <path d="M -2 -14 L 4 -5 L 8 -9 L 15 9 H 1 L 3 0 Z" fill="#5f646c" />
      <path
        d="M -6 -6 L -9 3 M -3 -1 L -5 7 M 6 -2 L 9 6"
        stroke="#4b4f56"
        strokeWidth={0.8}
        strokeLinecap="round"
      />
      <path
        d="M -11 6 L -7 2 L -4 3 L -1 -1 M 4 6 L 7 2 L 10 4"
        fill="none"
        stroke="#cfe0ee"
        strokeWidth={0.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M 5 1 l 1.3 -1.8 l 1.3 1.8 l -1.3 1.8 z" fill="#8fbfe6" stroke={INK} strokeWidth={0.35} />
      {snow && (
        <path
          d="M -2 -14 L -5.5 -7 L -3 -8 L -1 -6 L 1.5 -8.5 L 4 -5 Z"
          fill="#f4f6f8"
          stroke={INK}
          strokeWidth={0.5}
          strokeLinejoin="round"
        />
      )}
    </g>
  );
}

/** A mine entrance with a timber frame and an ore cart. */
function mine(x: number, y: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y})`}>
      <path d="M -10 6 Q -9 -7 0 -8 Q 9 -7 10 6 Z" fill="#6f747c" stroke={INK} strokeWidth={0.8} />
      <path
        d="M -4.5 6 V -2 H 4.5 V 6"
        fill="#1e1611"
        stroke="#7a5230"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d="M -5.5 -2.5 H 5.5" stroke="#7a5230" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M 6 8 H 15" stroke="#4b3a2a" strokeWidth={0.9} />
      <path d="M 7 4 H 14 L 13 7.5 H 8 Z" fill="#7a5230" stroke={INK} strokeWidth={0.7} />
      <circle cx={9} cy={8} r={1.1} fill={INK} />
      <circle cx={12.5} cy={8} r={1.1} fill={INK} />
      <path d="M 8 4 l 1.5 -2 l 1.5 1.5 l 1.5 -2 l 1.5 2.5" fill="#9fb3c4" stroke={INK} strokeWidth={0.5} />
    </g>
  );
}

/** Wind ripples across sand. */
function ripples(x: number, y: number, s: number, k: number) {
  return (
    <g
      key={k}
      transform={`translate(${x} ${y}) scale(${s})`}
      fill="none"
      stroke="#c4ae74"
      strokeWidth={0.9}
      strokeLinecap="round"
    >
      <path d="M -12 0 q 3 -2 6 0 t 6 0 t 6 0 t 6 0" />
      <path d="M -9 4 q 3 -2 6 0 t 6 0 t 6 0" />
    </g>
  );
}

/** A tall sand dune with a lit ridge and a shadowed lee side. */
function bigDune(x: number, y: number, s: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M -18 6 Q -6 -10 4 -9 Q 12 -6 18 6 Z" fill="#e0cb92" />
      <path d="M 4 -9 Q 12 -6 18 6 H 2 Q 6 -2 4 -9 Z" fill="#c7b075" />
      <path d="M -18 6 Q -6 -10 4 -9" fill="none" stroke="#f6ebc8" strokeWidth={1.2} strokeLinecap="round" />
    </g>
  );
}

/** Sun-bleached rocks. */
function rocks(x: number, y: number, k: number) {
  return (
    <g key={k} transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={4} rx={8} ry={1.8} fill="#0002" />
      <path d="M -7 4 Q -7 -3 -2 -3 Q 2 -4 3 4 Z" fill="#b9a98a" stroke={INK} strokeWidth={0.7} />
      <path d="M 1 4 Q 2 -1 5 -1 Q 8 0 8 4 Z" fill="#a8977a" stroke={INK} strokeWidth={0.7} />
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
    case 'hills': {
      const ps = spots(seed, 5, r, 0.48, 0.76);
      return (
        <g>
          {speckles(seed, r, 26, '#8e4526', 'sp')}
          {claymound(ps[0]!.x, ps[0]!.y, ps[0]!.s * 0.9, 0)}
          {clayPit(ps[1]!.x, ps[1]!.y, ps[1]!.s * 0.9, 1)}
          {brickPallet(ps[2]!.x, ps[2]!.y, 1.15, 2)}
          {brickPallet(ps[3]!.x, ps[3]!.y, 1.05, 3)}
          {kiln(ps[4]!.x, ps[4]!.y, 98)}
          {brickStack(-r * 0.12, r * 0.62, 99)}
        </g>
      );
    }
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
    case 'fields': {
      const rnd = rand(seed + 3);
      const flip = rnd() < 0.5 ? 1 : -1;
      return (
        <g>
          {plot(-r * 0.36, -r * 0.5, r * 0.5, r * 0.28, 1, 0)}
          {plot(r * 0.3, -r * 0.52, r * 0.44, r * 0.26, 0, 1)}
          {plot(-r * 0.55, r * 0.1, r * 0.3, r * 0.5, 0, 2)}
          {plot(r * 0.56, r * 0.12, r * 0.3, r * 0.48, 1, 3)}
          {plot(-r * 0.18, r * 0.58, r * 0.46, r * 0.24, 0, 4)}
          {windmill(flip * r * 0.4, r * 0.55, 5)}
          {sheaf(-flip * r * 0.66, -r * 0.12, 1, 6)}
          {sheaf(-flip * r * 0.52, r * 0.42, 0.9, 7)}
        </g>
      );
    }
    case 'mountains': {
      const ps = spots(seed, 6, r, 0.46, 0.76);
      return (
        <g>
          {speckles(seed, r, 30, '#5f646c', 'sp')}
          {ps.slice(0, 4).map((p, i) => crag(p.x, p.y, p.s * 1.05, i, i % 2 === 0))}
          {oreHeap(ps[4]!.x, ps[4]!.y, 1.2, 8)}
          {mine(ps[5]!.x, ps[5]!.y, 9)}
        </g>
      );
    }
    case 'desert': {
      const ps = spots(seed, 5, r, 0.5, 0.78);
      return (
        <g>
          {spots(seed + 1, 6, r, 0.2, 0.8).map((p, i) => ripples(p.x, p.y, p.s * 0.8, 20 + i))}
          {ps.slice(0, 3).map((p, i) => bigDune(p.x, p.y, p.s, i))}
          {rocks(ps[3]!.x, ps[3]!.y, 40)}
          {cactus(ps[4]!.x, ps[4]!.y, 50)}
          {cactus(-r * 0.62, r * 0.18, 51)}
        </g>
      );
    }
  }
}
