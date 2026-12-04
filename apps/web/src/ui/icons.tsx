/**
 * Webtan's own icon set: hand-built SVG, warm tabletop palette, no emoji (owner request, ART_DIRECTION.md).
 * Every icon is drawn on a 64x64 grid with a dark ink outline so it reads on parchment and on the board.
 */
import type { ReactElement, ReactNode, SVGProps } from 'react';
import type { DevCard, Resource } from '@webtan/engine';

import { THEME } from './theme';

const INK = '#3a2a1c';

type IconProps = { size?: number; title?: string } & Omit<SVGProps<SVGSVGElement>, 'children'>;

function Svg({ size = 28, title, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      {...rest}
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

// ---------------------------------------------------------------- resources

export function LumberIcon(p: IconProps) {
  const log = (y: number, x: number, w: number) => (
    <g key={`${x},${y}`}>
      <rect x={x} y={y - 7} width={w} height={14} rx={3} fill="#8a5a33" stroke={INK} strokeWidth={2} />
      <path
        d={`M ${x + 4} ${y - 2} h ${w - 14} M ${x + 8} ${y + 3} h ${w - 18}`}
        stroke="#6b4426"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <ellipse cx={x + w} cy={y} rx={6} ry={7} fill="#e0b277" stroke={INK} strokeWidth={2} />
      <ellipse cx={x + w} cy={y} rx={3.2} ry={4} fill="none" stroke="#b5814a" strokeWidth={1.3} />
      <circle cx={x + w} cy={y} r={1} fill="#b5814a" />
    </g>
  );
  return (
    <Svg {...p}>
      <ellipse cx={32} cy={56} rx={24} ry={4} fill="#0002" />
      {log(46, 6, 40)}
      {log(46, 18, 40)}
      {log(32, 12, 40)}
      <path d="M 40 14 q 6 -8 12 -6 q -2 6 -10 8 z" fill="#4f8a3a" stroke={INK} strokeWidth={1.5} />
    </Svg>
  );
}

/** One brick in three-quarter view: front, top and end faces, with a little texture. */
function brick3d(x: number, y: number, tone: string, key: string, w = 16, h = 9) {
  const d = 6; // depth offset (right and up)
  return (
    <g key={key}>
      <path
        d={`M ${x} ${y} l ${d} ${-d + 1} h ${w} l ${-d} ${d - 1} z`}
        fill="#eb9a70"
        stroke={INK}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <path
        d={`M ${x + w} ${y} l ${d} ${-d + 1} v ${h} l ${-d} ${d - 1} z`}
        fill="#7f341c"
        stroke={INK}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <rect x={x} y={y} width={w} height={h} fill={tone} stroke={INK} strokeWidth={1.5} />
      <path
        d={`M ${x + 3} ${y + 3} h 2 M ${x + 9} ${y + 6} h 3 M ${x + 12} ${y + 2.5} h 1.5`}
        stroke="#00000033"
        strokeWidth={1.3}
        strokeLinecap="round"
      />
    </g>
  );
}

export function BrickIcon(p: IconProps) {
  // A neat pyramid of bricks (3 + 2 + 1), each one clearly separate.
  return (
    <Svg {...p}>
      <ellipse cx={33} cy={56} rx={27} ry={4} fill="#0002" />
      {brick3d(5, 44, '#c45a35', 'b1')}
      {brick3d(22, 44, '#b24c2c', 'b2')}
      {brick3d(39, 44, '#cf6640', 'b3')}
      {brick3d(13.5, 33, '#cf6640', 'b4')}
      {brick3d(30.5, 33, '#c45a35', 'b5')}
      {brick3d(22, 22, '#b9502e', 'b6')}
    </Svg>
  );
}

export function WoolIcon(p: IconProps) {
  const puffs: [number, number, number][] = [
    [22, 32, 9],
    [32, 27, 10],
    [42, 31, 9],
    [47, 39, 8],
    [38, 41, 9],
    [27, 41, 9],
    [18, 39, 7],
  ];
  return (
    <Svg {...p}>
      <ellipse cx={32} cy={57} rx={22} ry={4} fill="#0002" />
      <path
        d="M 23 45 v 9 M 30 46 v 9 M 37 46 v 9 M 44 45 v 9"
        stroke={INK}
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      {puffs.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#f6f1e4" stroke={INK} strokeWidth={2} />
      ))}
      {puffs.map(([x, y, r], i) => (
        <circle key={`h${i}`} cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.45} fill="#fffdf6" />
      ))}
      <ellipse cx={13} cy={33} rx={7} ry={8} fill="#3d332b" stroke={INK} strokeWidth={2} />
      <ellipse
        cx={9}
        cy={28}
        rx={4}
        ry={2}
        fill="#3d332b"
        stroke={INK}
        strokeWidth={1.5}
        transform="rotate(-30 9 28)"
      />
      <circle cx={11} cy={32} r={1.4} fill="#fff" />
    </Svg>
  );
}

export function GrainIcon(p: IconProps) {
  const stalk = (angle: number, i: number) => (
    <g key={i} transform={`rotate(${angle} 32 56)`}>
      <path d="M 32 56 V 16" stroke="#b8902e" strokeWidth={2.2} />
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <ellipse
            cx={28.5}
            cy={18 + k * 5}
            rx={3}
            ry={5}
            fill="#f0c24e"
            stroke={INK}
            strokeWidth={1.3}
            transform={`rotate(-25 28.5 ${18 + k * 5})`}
          />
          <ellipse
            cx={35.5}
            cy={18 + k * 5}
            rx={3}
            ry={5}
            fill="#e5b23c"
            stroke={INK}
            strokeWidth={1.3}
            transform={`rotate(25 35.5 ${18 + k * 5})`}
          />
        </g>
      ))}
      <ellipse cx={32} cy={13} rx={2.8} ry={5} fill="#f0c24e" stroke={INK} strokeWidth={1.3} />
      <path d="M 32 9 V 3" stroke="#b8902e" strokeWidth={1} />
    </g>
  );
  return (
    <Svg {...p}>
      <ellipse cx={32} cy={58} rx={16} ry={3.5} fill="#0002" />
      {[-24, 24, -10, 10, 0].map(stalk)}
      <rect x={26} y={42} width={12} height={6} rx={2} fill="#9c4a2a" stroke={INK} strokeWidth={1.6} />
    </Svg>
  );
}

export function OreIcon(p: IconProps) {
  // Faceted nuggets of dark ore with bright metal veins and crystals: reads as ore, not as a mountain.
  const crystal = (x: number, y: number, k: number, key: string) => (
    <g key={key}>
      <path
        d={`M ${x} ${y} l ${3 * k} ${-4 * k} l ${3 * k} ${4 * k} l ${-3 * k} ${4 * k} z`}
        fill="#8fbfe6"
        stroke={INK}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <path d={`M ${x} ${y} l ${3 * k} ${-4 * k} v ${8 * k} z`} fill="#d8ecfb" />
    </g>
  );
  return (
    <Svg {...p}>
      <ellipse cx={33} cy={56} rx={26} ry={4} fill="#0002" />
      <path
        d="M 6 52 L 10 36 L 22 25 L 37 26 L 46 38 L 42 53 Z"
        fill="#4d545e"
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M 10 36 L 22 25 L 37 26 L 27 35 Z"
        fill="#7c8590"
        stroke={INK}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <path
        d="M 27 35 L 37 26 L 46 38 L 42 53 L 30 52 Z"
        fill="#3a4048"
        stroke={INK}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      <path
        d="M 12 46 L 18 40 L 24 42 L 28 37 M 33 47 L 37 41 L 41 43"
        fill="none"
        stroke="#d6e4f0"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {crystal(17, 34, 1, 'c1')}
      {crystal(31, 41, 1.15, 'c2')}
      <path
        d="M 40 55 L 44 44 L 52 40 L 59 45 L 57 55 Z"
        fill="#5a626d"
        stroke={INK}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <path
        d="M 44 44 L 52 40 L 59 45 L 50 47 Z"
        fill="#8a939e"
        stroke={INK}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      {crystal(48, 51, 0.8, 'c3')}
      <path d="M 24 15 v 7 M 20.5 18.5 h 7" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" />
      <path d="M 52 30 v 5 M 49.5 32.5 h 5" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

const RESOURCE_ICONS: Record<Resource, (p: IconProps) => ReactElement> = {
  lumber: LumberIcon,
  brick: BrickIcon,
  wool: WoolIcon,
  grain: GrainIcon,
  ore: OreIcon,
};

export function ResourceIcon({ resource, ...p }: IconProps & { resource: Resource }) {
  const C = RESOURCE_ICONS[resource];
  return <C {...p} />;
}

// ---------------------------------------------------------------- pieces

export function RoadIcon({ color = '#c8a06a', ...p }: IconProps & { color?: string }) {
  return (
    <Svg {...p}>
      <g transform="rotate(-30 32 32)">
        <rect x={8} y={26} width={48} height={12} rx={3} fill={color} stroke={INK} strokeWidth={2.2} />
        <path d="M 12 30 h 40" stroke="#ffffff55" strokeWidth={2} strokeLinecap="round" />
      </g>
    </Svg>
  );
}

/**
 * A cottage in three-quarter view: lit gable front, shaded side wall, tiled roof plane, chimney.
 * `color` is the wall colour (player colour on the board, plaster in menus).
 */
export function SettlementIcon({ color = '#e9d9a6', ...p }: IconProps & { color?: string }) {
  return (
    <Svg {...p}>
      <ellipse cx={34} cy={55} rx={22} ry={4} fill="#0003" />
      {/* side wall (shaded) */}
      <path
        d="M 31 34 L 51 26 V 46 L 31 54 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 31 34 L 51 26 V 46 L 31 54 Z" fill="#000" opacity={0.28} />
      <path d="M 39 37 l 6 -2.4 v 6 l -6 2.4 z" fill="#f6dc8a" stroke={INK} strokeWidth={1.4} />
      {/* front gable */}
      <path
        d="M 11 54 V 34 L 21 22 L 31 34 V 54 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 11 34 H 31" stroke={INK} strokeWidth={1.4} opacity={0.55} />
      <path d="M 17.5 54 V 44 a 3.5 3.5 0 0 1 7 0 V 54 Z" fill="#5a3a22" stroke={INK} strokeWidth={1.4} />
      <circle cx={21} cy={29} r={2.2} fill="#f6dc8a" stroke={INK} strokeWidth={1.2} />
      {/* chimney */}
      <path d="M 41 17 V 9 h 5 v 6" fill="#9a6a4a" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
      {/* roof plane with tile rows */}
      <path
        d="M 20 21 L 41 12.5 L 55 27 L 33 36 Z"
        fill="#a8482a"
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path
        d="M 24 25 L 45 16.6 M 28 29.5 L 49.5 21 M 31 33.3 L 52.5 24.6"
        stroke="#7d321b"
        strokeWidth={1.5}
      />
      <path d="M 20 21 L 41 12.5" stroke="#d27a52" strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

/** A walled town: crenellated stone tower with a pennant, and a tall hall beside it. */
export function CityIcon({ color = '#e9d9a6', ...p }: IconProps & { color?: string }) {
  return (
    <Svg {...p}>
      <ellipse cx={34} cy={57} rx={26} ry={4} fill="#0003" />
      {/* tower side + front */}
      <path
        d="M 25 20 L 32 17 V 53 L 25 56 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 25 20 L 32 17 V 53 L 25 56 Z" fill="#000" opacity={0.28} />
      <path d="M 8 56 V 20 H 25 V 56 Z" fill={color} stroke={INK} strokeWidth={2.2} strokeLinejoin="round" />
      {/* merlons */}
      <path
        d="M 7 21 V 14 h 4.5 v 4 h 3 v -4 h 4.5 v 4 h 3 v -4 h 4 v 7 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path d="M 26 21 V 14 l 6 -2.5 v 7" fill={color} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <path d="M 26 14 l 6 -2.5 v 7 L 26 21 Z" fill="#000" opacity={0.28} />
      {/* stone courses */}
      <path
        d="M 8 31 H 25 M 8 42 H 25 M 14 20 v 11 M 19 31 v 11 M 13 42 v 14"
        stroke={INK}
        strokeWidth={1.1}
        opacity={0.4}
      />
      <path d="M 14 30 v -5 a 2.5 2.5 0 0 1 5 0 v 5 Z" fill="#3a2a1c" />
      {/* pennant */}
      <path d="M 16.5 14 V 2" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <path
        d="M 17 2.5 L 28 5.5 L 17 9 Z"
        fill="#c23b2a"
        stroke={INK}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {/* hall side + front + roof */}
      <path
        d="M 46 38 L 58 33 V 52 L 46 57 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 46 38 L 58 33 V 52 L 46 57 Z" fill="#000" opacity={0.28} />
      <path d="M 50 41 l 4 -1.6 v 5 l -4 1.6 z" fill="#f6dc8a" stroke={INK} strokeWidth={1.2} />
      <path
        d="M 30 57 V 38 L 38 27 L 46 38 V 57 Z"
        fill={color}
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 34.5 57 V 49 a 3.5 3.5 0 0 1 7 0 V 57 Z" fill="#5a3a22" stroke={INK} strokeWidth={1.4} />
      <rect x={35.5} y={40} width={5} height={5} fill="#f6dc8a" stroke={INK} strokeWidth={1.2} />
      <path
        d="M 37.5 26 L 50 21 L 60 33.5 L 47 39 Z"
        fill="#a8482a"
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 40.5 30 L 53 25 M 43.8 34.5 L 56.5 29.3" stroke="#7d321b" strokeWidth={1.4} />
      <path d="M 37.5 26 L 50 21" stroke="#d27a52" strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

// ---------------------------------------------------------------- cards and awards

export function CardBackIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect
        x={18}
        y={10}
        width={30}
        height={42}
        rx={4}
        fill="#7a5a8c"
        stroke={INK}
        strokeWidth={2}
        transform="rotate(10 33 31)"
      />
      <rect x={14} y={12} width={30} height={42} rx={4} fill="#f4ebd0" stroke={INK} strokeWidth={2} />
      <rect x={18} y={16} width={22} height={34} rx={2} fill="none" stroke="#c4a56a" strokeWidth={1.6} />
      <path d="M 29 25 l 4 8 l -4 8 l -4 -8 z" fill="#c4683f" stroke={INK} strokeWidth={1.3} />
    </Svg>
  );
}

export function ScrollIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 16 12 H 46 a 6 6 0 0 1 0 12 H 44 V 50 a 6 6 0 0 1 -6 6 H 12 a 6 6 0 0 1 0 -12 H 16 Z"
        fill="#efe0f5"
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 16 12 a 6 6 0 0 0 0 12 H 44" fill="none" stroke={INK} strokeWidth={2} />
      <path
        d="M 22 32 h 16 M 22 38 h 14 M 22 44 h 10"
        stroke="#7a5a8c"
        strokeWidth={2}
        strokeLinecap="round"
      />
      <circle cx={40} cy={48} r={6} fill="#b5312a" stroke={INK} strokeWidth={1.6} />
    </Svg>
  );
}

export function KnightIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 50 8 L 54 12 L 26 40 L 22 36 Z"
        fill="#d7dde3"
        stroke={INK}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <path d="M 18 34 l 12 12 M 20 44 l -6 6" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      <path
        d="M 12 16 H 38 V 34 C 38 46 25 54 25 54 C 25 54 12 46 12 34 Z"
        fill="#2e6fd8"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <path d="M 25 20 V 48 M 15 30 H 35" stroke="#f2d36b" strokeWidth={4} />
    </Svg>
  );
}

export function StarIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 32 6 L 39.6 22.6 L 57.7 24.6 L 44.2 36.8 L 48 54.7 L 32 45.6 L 16 54.7 L 19.8 36.8 L 6.3 24.6 L 24.4 22.6 Z"
        fill="#f2c84b"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <path d="M 32 14 L 36 24 L 32 40 L 28 24 Z" fill="#fff3b8" opacity={0.7} />
    </Svg>
  );
}

export function LongestRoadIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={32} cy={32} r={26} fill="#f4ebd0" stroke={INK} strokeWidth={2.4} />
      <path
        d="M 14 44 L 26 32 L 38 38 L 50 22"
        fill="none"
        stroke="#8a5a33"
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 14 44 L 26 32 L 38 38 L 50 22"
        fill="none"
        stroke="#e0b277"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function LargestArmyIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={32} cy={32} r={26} fill="#f4ebd0" stroke={INK} strokeWidth={2.4} />
      <path d="M 18 46 L 44 18 M 46 46 L 20 18" stroke="#8a9099" strokeWidth={5} strokeLinecap="round" />
      <path d="M 18 46 L 44 18 M 46 46 L 20 18" stroke="#d7dde3" strokeWidth={2} strokeLinecap="round" />
      <path d="M 14 42 l 8 8 M 50 42 l -8 8" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

const DEV_ICONS: Record<DevCard, (p: IconProps) => ReactElement> = {
  knight: KnightIcon,
  roadBuilding: (p) => <RoadIcon {...p} />,
  yearOfPlenty: GrainIcon,
  monopoly: (p) => (
    <Svg {...p}>
      <circle cx={32} cy={34} r={20} fill="#f2c84b" stroke={INK} strokeWidth={2.4} />
      <path
        d="M 18 18 L 22 8 L 32 16 L 42 8 L 46 18 Z"
        fill="#f2c84b"
        stroke={INK}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <text
        x={32}
        y={42}
        textAnchor="middle"
        fontSize={22}
        fontWeight={700}
        fill={INK}
        fontFamily="Fraunces, Georgia, serif"
      >
        M
      </text>
    </Svg>
  ),
  victoryPoint: StarIcon,
};

export function DevCardIcon({ card, ...p }: IconProps & { card: DevCard }) {
  const C = DEV_ICONS[card];
  return <C {...p} />;
}

// ---------------------------------------------------------------- interface

export function DieFace({ value, size = 44 }: { value: number; size?: number }) {
  const pips: Record<number, [number, number][]> = {
    1: [[32, 32]],
    2: [
      [20, 20],
      [44, 44],
    ],
    3: [
      [18, 18],
      [32, 32],
      [46, 46],
    ],
    4: [
      [20, 20],
      [44, 20],
      [20, 44],
      [44, 44],
    ],
    5: [
      [18, 18],
      [46, 18],
      [32, 32],
      [18, 46],
      [46, 46],
    ],
    6: [
      [20, 16],
      [44, 16],
      [20, 32],
      [44, 32],
      [20, 48],
      [44, 48],
    ],
  };
  // A small ivory die seen slightly from above (D231, visual review C): the front face sits on a darker side that
  // shows along the bottom, with a soft shine on the top edge and pips pressed in. Same colours as the 3D dice.
  const D = THEME.dice;
  return (
    <Svg size={size} title={`${value}`}>
      <rect x={4} y={8} width={56} height={54} rx={12} fill={D.edge} stroke={INK} strokeWidth={2.4} />
      <rect x={4} y={3} width={56} height={53} rx={12} fill={D.body} stroke={INK} strokeWidth={2.4} />
      <path
        d="M12 7.5 h40 a7 7 0 0 1 6 4"
        fill="none"
        stroke="#ffffff"
        strokeWidth={2.4}
        strokeLinecap="round"
        opacity={0.85}
      />
      <rect
        x={8.5}
        y={7.5}
        width={47}
        height={44}
        rx={9}
        fill="none"
        stroke={D.edge}
        strokeWidth={1.4}
        opacity={0.7}
      />
      {(pips[value] ?? []).map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y * 0.94 - 0.4})`}>
          <circle r={5.6} fill={value === 1 ? D.one : D.pip} />
          <circle cx={-1.6} cy={-1.8} r={1.5} fill="#ffffff" opacity={0.28} />
        </g>
      ))}
    </Svg>
  );
}

export function BankIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 6 24 L 32 8 L 58 24 Z"
        fill="#c4a56a"
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <rect x={8} y={24} width={48} height={5} fill="#e9d9a6" stroke={INK} strokeWidth={2} />
      {[13, 25, 37, 49].map((x) => (
        <rect key={x} x={x - 3} y={29} width={6} height={19} fill="#f4ebd0" stroke={INK} strokeWidth={1.8} />
      ))}
      <rect x={5} y={48} width={54} height={7} fill="#c4a56a" stroke={INK} strokeWidth={2} />
    </Svg>
  );
}

function TradeArt() {
  const card = (x: number, y: number, rot: number, edge: string, mark: ReactNode) => (
    <g transform={`rotate(${rot} ${x + 11} ${y + 15})`}>
      <rect x={x} y={y} width={22} height={30} rx={3} fill="#f6ecd2" stroke={INK} strokeWidth={2} />
      <rect x={x + 3} y={y + 3} width={16} height={24} rx={2} fill="none" stroke={edge} strokeWidth={2} />
      {mark}
    </g>
  );
  return (
    <>
      <ellipse cx={32} cy={56} rx={20} ry={3.5} fill="#0002" />
      {card(
        10,
        18,
        -12,
        '#b5562d',
        <path d="M 16 33 h 10 M 21 28 v 10" stroke="#b5562d" strokeWidth={3} strokeLinecap="round" />,
      )}
      {card(
        32,
        18,
        12,
        '#4f8a3a',
        <path d="M 38 33 h 10 M 43 28 v 10" stroke="#4f8a3a" strokeWidth={3} strokeLinecap="round" />,
      )}
      {/* swap arrows */}
      <path d="M 16 14 Q 32 2 48 13" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M 16 14 Q 32 2 48 13" fill="none" stroke="#e0b04a" strokeWidth={2.6} strokeLinecap="round" />
      <path
        d="M 42 8 L 50 14 L 41 16.5 Z"
        fill="#e0b04a"
        stroke={INK}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d="M 48 54 Q 32 63 16 54" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <path d="M 48 54 Q 32 63 16 54" fill="none" stroke="#e0b04a" strokeWidth={2.6} strokeLinecap="round" />
      <path
        d="M 22 59.5 L 14 54 L 23 51.5 Z"
        fill="#e0b04a"
        stroke={INK}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </>
  );
}

/** Two cards changing hands. */
export function TradeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <TradeArt />
    </Svg>
  );
}

/** Trade offers blocked: the trade picture under a red "no" ring. */
export function BlockTradeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g opacity={0.75}>
        <TradeArt />
      </g>
      <circle cx={32} cy={33} r={22} fill="none" stroke={INK} strokeWidth={7} />
      <circle cx={32} cy={33} r={22} fill="none" stroke="#c23b2a" strokeWidth={4} />
      <path d="M 17 18 L 47 48" stroke={INK} strokeWidth={7} strokeLinecap="round" />
      <path d="M 17 18 L 47 48" stroke="#c23b2a" strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

export function BookIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 32 14 C 24 8 14 9 8 12 V 52 C 14 49 24 48 32 54 C 40 48 50 49 56 52 V 12 C 50 9 40 8 32 14 Z"
        fill="#f4ebd0"
        stroke={INK}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M 32 14 V 54" stroke={INK} strokeWidth={2} />
      <path
        d="M 14 22 h 12 M 14 30 h 12 M 14 38 h 10 M 38 22 h 12 M 38 30 h 12 M 38 38 h 9"
        stroke="#a88a5e"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ChartIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x={8} y={8} width={48} height={48} rx={6} fill="#f4ebd0" stroke={INK} strokeWidth={2.2} />
      {(
        [
          [14, 34],
          [22, 26],
          [30, 16],
          [38, 24],
          [46, 36],
        ] as [number, number][]
      ).map(([x, y]) => (
        <rect key={x} x={x} y={y} width={6} height={48 - y} fill="#c4683f" stroke={INK} strokeWidth={1.4} />
      ))}
    </Svg>
  );
}

export function HelpIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={32} cy={32} r={24} fill="#f4ebd0" stroke={INK} strokeWidth={2.4} />
      <path
        d="M 24 25 C 24 15 40 15 40 25 C 40 32 32 32 32 39"
        fill="none"
        stroke={INK}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <circle cx={32} cy={47} r={3} fill={INK} />
    </Svg>
  );
}

/** Settings (main menu, D234): a brass cog. */
export function GearIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 52.8 24.9 L 54.0 30.5 L 48.5 33.1 L 47.6 37.3 L 51.7 41.7 L 48.6 46.5 L 42.9 44.4 L 39.3 46.8 L 39.1 52.8 L 33.5 54.0 L 30.9 48.5 L 26.7 47.6 L 22.3 51.7 L 17.5 48.6 L 19.6 42.9 L 17.2 39.3 L 11.2 39.1 L 10.0 33.5 L 15.5 30.9 L 16.4 26.7 L 12.3 22.3 L 15.4 17.5 L 21.1 19.6 L 24.7 17.2 L 24.9 11.2 L 30.5 10.0 L 33.1 15.5 L 37.3 16.4 L 41.7 12.3 L 46.5 15.4 L 44.4 21.1 L 46.8 24.7 Z"
        fill="#d9a441"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <circle cx={32} cy={32} r={8} fill="#f4ebd0" stroke={INK} strokeWidth={2.4} />
    </Svg>
  );
}

export function MenuIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={32} cy={32} r={24} fill="#f4ebd0" stroke={INK} strokeWidth={2.4} />
      <path d="M 20 24 h 24 M 20 32 h 24 M 20 40 h 24" stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

export function ChatIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 10 14 H 54 V 42 H 28 L 16 52 V 42 H 10 Z"
        fill="#f4ebd0"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      <circle cx={22} cy={28} r={3} fill={INK} />
      <circle cx={32} cy={28} r={3} fill={INK} />
      <circle cx={42} cy={28} r={3} fill={INK} />
    </Svg>
  );
}

export function CopyIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x={20} y={8} width={30} height={38} rx={4} fill="#e9dcb8" stroke={INK} strokeWidth={2.2} />
      <rect x={12} y={18} width={30} height={38} rx={4} fill="#f4ebd0" stroke={INK} strokeWidth={2.2} />
      <path
        d="M 18 28 h 18 M 18 35 h 18 M 18 42 h 12"
        stroke="#a88a5e"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CompassIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={32} cy={32} r={24} fill="#f4ebd0" stroke={INK} strokeWidth={2.4} />
      <path
        d="M 32 12 L 38 32 L 32 52 L 26 32 Z"
        fill="#b5312a"
        stroke={INK}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path
        d="M 32 32 L 38 32 L 32 52 L 26 32 Z"
        fill="#f4ebd0"
        stroke={INK}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <circle cx={32} cy={32} r={3} fill={INK} />
    </Svg>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 12 34 L 26 48 L 52 18"
        fill="none"
        stroke={INK}
        strokeWidth={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 12 34 L 26 48 L 52 18"
        fill="none"
        stroke="#6fbf4e"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CrossIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M 16 16 L 48 48 M 48 16 L 16 48" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <path d="M 16 16 L 48 48 M 48 16 L 16 48" stroke="#d64541" strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

export function BotIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x={14} y={20} width={36} height={30} rx={8} fill="#d7dde3" stroke={INK} strokeWidth={2.4} />
      <path d="M 32 20 V 10" stroke={INK} strokeWidth={2.4} />
      <circle cx={32} cy={9} r={4} fill="#c4683f" stroke={INK} strokeWidth={2} />
      <circle cx={25} cy={33} r={4} fill={INK} />
      <circle cx={39} cy={33} r={4} fill={INK} />
      <path d="M 24 42 h 16" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

export function EndTurnIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M 12 14 L 32 32 L 12 50 Z M 32 14 L 52 32 L 32 50 Z"
        fill="#f4ebd0"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Sound on/off: a wooden-toned speaker with sound waves, or a red cross when muted. */
export function SoundIcon({ muted = false, ...p }: IconProps & { muted?: boolean }) {
  return (
    <Svg {...p}>
      <path
        d="M 10 25 H 21 L 34 13 V 51 L 21 39 H 10 Z"
        fill="#c8a06a"
        stroke={INK}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="M 42 24 L 56 40 M 56 24 L 42 40" stroke="#c23b2a" strokeWidth={4.5} strokeLinecap="round" />
      ) : (
        <g fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round">
          <path d="M 41 24 Q 46 32 41 40" />
          <path d="M 47 18 Q 56 32 47 46" />
        </g>
      )}
    </Svg>
  );
}

/**
 * The robber as a hooded bandit (D198), drawn round (0, 0) about 44 units tall: the 2D board's robber and the
 * RobberIcon share it, so they always match the 3D piece.
 */
export function BanditArt() {
  const B = THEME.pieces.bandit;
  const line = { stroke: THEME.pieces.outline, strokeWidth: 1.4, strokeLinejoin: 'round' as const };
  return (
    <>
      <ellipse cx={2} cy={21} rx={14} ry={5} fill="#0007" />
      {/* loot sack behind the shoulder */}
      <ellipse cx={-9} cy={-2} rx={7} ry={8} fill={B.sack} {...line} />
      <path d="M -6 -9 l 3 -3" stroke={B.rope} strokeWidth={2.2} strokeLinecap="round" />
      {/* plinth */}
      <ellipse cx={0} cy={19} rx={12.5} ry={3.6} fill={B.plinth} {...line} />
      {/* cloak, flaring to the hem */}
      <path d="M -10 18 C -9 8 -7 2 -6.5 -3 L 6.5 -3 C 7 2 9 8 10 18 Z" fill={B.cloak} {...line} />
      <path d="M 0 0 L 0 17" stroke="#00000033" strokeWidth={1.2} />
      {/* strap across the chest, belt and buckle */}
      <path d="M -6 -2 L 6.5 7" stroke={B.rope} strokeWidth={1.6} />
      <rect x={-8} y={7.5} width={16} height={2.6} fill={B.belt} />
      <rect x={-1.8} y={7} width={3.6} height={3.6} fill={B.buckle} stroke={B.rope} strokeWidth={0.6} />
      {/* dagger at the hip */}
      <path d="M 8.5 9 l 3 7" stroke={B.blade} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M 7.4 9.6 l 2.6 -1.2" stroke={B.buckle} strokeWidth={1.4} strokeLinecap="round" />
      {/* hood, pointed at the top, its dark opening with glowing eyes over a red mask */}
      <path d="M -8.5 -2 C -9.5 -10 -5 -18 0 -21 C 5 -18 9.5 -10 8.5 -2 Z" fill={B.hood} {...line} />
      <ellipse cx={0} cy={-8.5} rx={5.3} ry={5.6} fill={B.shadow} stroke={B.hood} strokeWidth={1.6} />
      <path d="M -4.6 -7.4 Q 0 -4.8 4.6 -7.4 L 4 -5 Q 0 -2.8 -4 -5 Z" fill={B.mask} />
      <ellipse cx={-2.1} cy={-9.6} rx={1.3} ry={0.8} fill={B.eyes} />
      <ellipse cx={2.1} cy={-9.6} rx={1.3} ry={0.8} fill={B.eyes} />
    </>
  );
}

export function RobberIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <g transform="translate(32 35) scale(1.25)">
        <BanditArt />
      </g>
    </Svg>
  );
}
