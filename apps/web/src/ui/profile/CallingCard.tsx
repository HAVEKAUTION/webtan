/**
 * Calling cards: wide painted banners for the profile showcase (owner 2026-12-01). Each is a small hand-built SVG
 * scene in the board's palette: our own art, no outside assets (CLAUDE.md). 600 x 150, scales to any width.
 */
import { useId, type ReactNode } from 'react';
import type { CardId } from '../../progress/cosmetics';

/** Hills as a smooth band: points along the top edge, filled down to the bottom. */
function hills(points: [number, number][], fill: string, opacity = 1) {
  const d = `M0 150 L${points.map(([x, y]) => `${x} ${y}`).join(' L')} L600 150 Z`;
  return <path d={d} fill={fill} opacity={opacity} />;
}

function pine(x: number, y: number, h: number, fill: string, key: string) {
  return (
    <g key={key}>
      <rect x={x - h * 0.05} y={y - h * 0.15} width={h * 0.1} height={h * 0.2} fill="#4a3220" />
      <path
        d={`M${x} ${y - h} L${x + h * 0.32} ${y - h * 0.15} L${x - h * 0.32} ${y - h * 0.15} Z`}
        fill={fill}
      />
      <path
        d={`M${x} ${y - h * 1.15} L${x + h * 0.24} ${y - h * 0.55} L${x - h * 0.24} ${y - h * 0.55} Z`}
        fill={fill}
      />
    </g>
  );
}

function scene(id: CardId, g: (n: string) => string): ReactNode {
  switch (id) {
    case 'harbour':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('sky')})`} />
          <circle cx="470" cy="60" r="26" fill="#ffe2a0" opacity="0.9" />
          {hills(
            [
              [0, 95],
              [120, 80],
              [240, 92],
              [600, 98],
            ],
            '#6f9a72',
            0.7,
          )}
          <rect y="100" width="600" height="50" fill="#2f7f8f" />
          {[110, 122, 134].map((y, i) => (
            <path
              key={y}
              d={`M${30 + i * 40} ${y} q20 -6 40 0 t40 0 t40 0`}
              stroke="#bfe6ea"
              strokeWidth="2"
              fill="none"
              opacity="0.6"
            />
          ))}
          <g transform="translate(300 96)">
            <path d="M-38 0 L38 0 L28 14 L-28 14 Z" fill="#6b4a2a" />
            <rect x="-2" y="-44" width="4" height="44" fill="#4a3220" />
            <path d="M2 -42 L30 -6 L2 -6 Z" fill="#f4ebd0" />
            <path d="M-2 -36 L-24 -6 L-2 -6 Z" fill="#e6d5a8" />
          </g>
        </>
      );
    case 'fields':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('dusk')})`} />
          <circle cx="120" cy="70" r="30" fill="#ffd27a" />
          {hills(
            [
              [0, 80],
              [200, 70],
              [420, 84],
              [600, 74],
            ],
            '#d9a93f',
          )}
          {hills(
            [
              [0, 105],
              [300, 96],
              [600, 108],
            ],
            '#e8c14a',
          )}
          {Array.from({ length: 14 }, (_, i) => (
            <path
              key={i}
              d={`M${i * 46 - 20} 150 Q${i * 46 + 10} 118 ${i * 46 + 40} 104`}
              stroke="#b88a28"
              strokeWidth="3"
              fill="none"
            />
          ))}
          <g transform="translate(470 70)">
            <rect x="-8" y="0" width="16" height="34" fill="#f4ebd0" />
            <path d="M-10 0 L0 -12 L10 0 Z" fill="#b5562d" />
            {[0, 90, 180, 270].map((a) => (
              <rect
                key={a}
                x="-2"
                y="-30"
                width="4"
                height="30"
                fill="#6b4a2a"
                transform={`rotate(${a + 20})`}
              />
            ))}
          </g>
        </>
      );
    case 'forest':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('dawn')})`} />
          {hills(
            [
              [0, 70],
              [150, 55],
              [330, 72],
              [600, 60],
            ],
            '#9cbf9a',
            0.6,
          )}
          {Array.from({ length: 16 }, (_, i) =>
            pine(20 + i * 38, 112, 46 + (i % 3) * 10, '#3f7a4a', `a${i}`),
          )}
          {Array.from({ length: 13 }, (_, i) => pine(i * 48, 152, 62 + (i % 2) * 14, '#2f6b3a', `b${i}`))}
        </>
      );
    case 'quarry':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('warm')})`} />
          {hills(
            [
              [0, 60],
              [140, 40],
              [260, 70],
              [400, 45],
              [600, 66],
            ],
            '#a8553a',
          )}
          {hills(
            [
              [0, 100],
              [200, 88],
              [400, 104],
              [600, 92],
            ],
            '#c4683f',
          )}
          {Array.from({ length: 6 }, (_, r) =>
            Array.from({ length: 4 }, (_, c) => (
              <rect
                key={`${r}-${c}`}
                x={430 + c * 34 + (r % 2) * 17}
                y={92 + r * 10}
                width="30"
                height="8"
                rx="1"
                fill="#b54a2c"
                stroke="#7a2f1c"
              />
            )),
          )}
        </>
      );
    case 'peaks':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('mist')})`} />
          {hills(
            [
              [0, 110],
              [90, 40],
              [170, 95],
              [260, 25],
              [360, 100],
              [460, 50],
              [600, 105],
            ],
            '#8a8f98',
          )}
          <path
            d="M260 25 L280 48 L246 46 Z M90 40 L106 58 L76 57 Z M460 50 L476 66 L446 66 Z"
            fill="#f2f2f2"
          />
          {hills(
            [
              [0, 125],
              [300, 115],
              [600, 128],
            ],
            '#6d727a',
          )}
          <rect y="88" width="600" height="20" fill="#ffffff" opacity="0.25" />
        </>
      );
    case 'meadow':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('sky')})`} />
          {hills(
            [
              [0, 80],
              [160, 66],
              [360, 84],
              [600, 70],
            ],
            '#8cc152',
          )}
          {hills(
            [
              [0, 112],
              [260, 100],
              [600, 116],
            ],
            '#79ad45',
          )}
          {[
            [120, 96],
            [180, 104],
            [260, 92],
            [330, 108],
            [420, 98],
            [500, 106],
          ].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <ellipse rx="12" ry="8" fill="#f8f4ea" />
              <circle cx="11" cy="-2" r="4" fill="#3a2a1c" />
            </g>
          ))}
          <ellipse cx="60" cy="120" rx="34" ry="8" fill="#5ab3c7" />
        </>
      );
    case 'lighthouse':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('night')})`} />
          {Array.from({ length: 26 }, (_, i) => (
            <circle key={i} cx={(i * 97) % 600} cy={(i * 37) % 80} r={i % 4 === 0 ? 1.6 : 1} fill="#fffbe6" />
          ))}
          <path d="M408 46 L600 10 L600 80 Z" fill="#ffe9a8" opacity="0.18" />
          {hills(
            [
              [300, 150],
              [360, 104],
              [460, 98],
              [520, 150],
            ],
            '#2b2f36',
          )}
          <g transform="translate(410 46)">
            <path d="M-10 54 L10 54 L7 0 L-7 0 Z" fill="#f4ebd0" />
            <rect x="-8" y="18" width="16" height="7" fill="#b5562d" />
            <rect x="-8" y="36" width="16" height="7" fill="#b5562d" />
            <rect x="-7" y="-10" width="14" height="10" fill="#ffe9a8" />
          </g>
          <rect y="118" width="600" height="32" fill="#163848" />
        </>
      );
    case 'storm':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('storm')})`} />
          <path d="M420 0 L404 46 L420 46 L398 96" stroke="#ffeeb0" strokeWidth="3" fill="none" />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M${i * 100 - 40} 150 Q${i * 100} ${96 - (i % 2) * 14} ${i * 100 + 50} 118 Q${i * 100 + 70} 104 ${i * 100 + 60} 150 Z`}
              fill={i % 2 ? '#1f4f5f' : '#2a6676'}
            />
          ))}
          <g transform="translate(180 98) rotate(-12)">
            <path d="M-30 0 L30 0 L22 12 L-22 12 Z" fill="#4a3220" />
            <rect x="-2" y="-36" width="4" height="36" fill="#3a2a1c" />
            <path d="M2 -34 L22 -8 L2 -8 Z" fill="#d8cfb6" />
          </g>
        </>
      );
    case 'robber':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('night')})`} />
          <circle cx="300" cy="80" r="70" fill="#ffcf73" opacity="0.12" />
          <circle cx="300" cy="80" r="40" fill="#ffcf73" opacity="0.16" />
          {hills(
            [
              [0, 120],
              [600, 124],
            ],
            '#1e1a16',
          )}
          <g transform="translate(300 60)">
            <path d="M-26 64 Q-26 20 0 18 Q26 20 26 64 Z" fill="#2a2420" />
            <circle cy="6" r="15" fill="#2a2420" />
            <rect x="22" y="22" width="10" height="16" rx="2" fill="#ffcf73" />
            <path d="M27 22 L27 14" stroke="#6b4a2a" strokeWidth="2" />
          </g>
        </>
      );
    case 'founder':
      // First voyage (Founding Tester, D185): a little ship sailing out at sunrise toward a new island, a pennant flying
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('dusk')})`} />
          <circle cx="470" cy="104" r="34" fill="#fff1c2" opacity="0.9" />
          {hills(
            [
              [380, 112],
              [440, 92],
              [520, 88],
              [600, 104],
            ],
            '#6f8f4e',
          )}
          <rect y="108" width="600" height="42" fill="#2f7f93" />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={410 + i * 28}
              y={114 + i * 7}
              width={90 - i * 16}
              height="2"
              fill="#fff1c2"
              opacity="0.5"
            />
          ))}
          <g transform="translate(200 104)">
            <path d="M-46 0 L46 0 L34 16 L-34 16 Z" fill="#6b4226" />
            <rect x="-2" y="-62" width="4" height="62" fill="#3a2a1c" />
            <path d="M3 -58 Q34 -36 3 -8 Z" fill="#f8f1dc" />
            <path d="M-3 -54 Q-30 -34 -3 -12 Z" fill="#efe4c4" />
            <path d="M2 -62 L26 -68 L2 -74 Z" fill="#c0392b" />
          </g>
          <path d="M150 122 Q200 116 250 122" stroke="#e8f6f8" strokeWidth="2" fill="none" opacity="0.6" />
        </>
      );
    case 'bugHunter':
      // Bug hunter's lamp (D185): a lantern's light on a hex tile, catching a beetle
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('night')})`} />
          <circle cx="250" cy="96" r="90" fill="#ffcf73" opacity="0.1" />
          <circle cx="250" cy="96" r="52" fill="#ffcf73" opacity="0.14" />
          <path d="M150 150 L190 92 L310 92 L350 150 Z" fill="#7a5a34" />
          <path d="M150 150 L190 92 L310 92 L350 150" fill="none" stroke="#a9824e" strokeWidth="3" />
          <g transform="translate(262 116)">
            <ellipse rx="16" ry="11" fill="#2f6b3a" />
            <path d="M0 -11 L0 11" stroke="#1d4426" strokeWidth="2" />
            <circle cx="0" cy="-14" r="6" fill="#1d4426" />
            {[-1, 1].map((sd) =>
              [-6, 0, 6].map((y) => (
                <path
                  key={`${sd}${y}`}
                  d={`M${sd * 14} ${y} L${sd * 24} ${y + 4}`}
                  stroke="#1d4426"
                  strokeWidth="2"
                />
              )),
            )}
            <path d="M-3 -19 L-8 -27 M3 -19 L8 -27" stroke="#1d4426" strokeWidth="1.5" />
          </g>
          <g transform="translate(420 34)">
            <path d="M0 0 L0 -20" stroke="#6b4a2a" strokeWidth="3" />
            <rect x="-14" y="0" width="28" height="36" rx="4" fill="#3a2a1c" />
            <rect x="-9" y="5" width="18" height="26" rx="3" fill="#ffcf73" />
            <path d="M-16 0 L16 0 L10 -8 L-10 -8 Z" fill="#3a2a1c" />
          </g>
          <path d="M410 68 L226 102 L300 148 L428 70 Z" fill="#ffe9a8" opacity="0.12" />
        </>
      );
    case 'cup':
      // Golden cup (a full run in the weekly cup, D219): a trophy on a gold-lit plinth, rays behind
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('night')})`} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <path
                key={i}
                d={`M300 70 L${300 + Math.cos(a) * 340} ${70 + Math.sin(a) * 340} L${300 + Math.cos(a + 0.18) * 340} ${70 + Math.sin(a + 0.18) * 340} Z`}
                fill="#f0cf6a"
                opacity="0.08"
              />
            );
          })}
          <circle cx="300" cy="68" r="62" fill="#f0cf6a" opacity="0.12" />
          <rect x="250" y="122" width="100" height="22" rx="3" fill="#5a3d22" />
          <rect x="262" y="112" width="76" height="12" rx="2" fill="#7a5a34" />
          <path d="M290 112 L292 96 L308 96 L310 112 Z" fill={`url(#${g('gold')})`} />
          <path
            d="M262 30 L338 30 L334 58 Q330 92 300 96 Q270 92 266 58 Z"
            fill={`url(#${g('gold')})`}
            stroke="#8a6420"
            strokeWidth="2"
          />
          <path d="M266 40 Q238 40 242 60 Q246 76 270 76" fill="none" stroke="#c99a3a" strokeWidth="6" />
          <path d="M334 40 Q362 40 358 60 Q354 76 330 76" fill="none" stroke="#c99a3a" strokeWidth="6" />
          <path d="M276 38 Q278 70 296 84" fill="none" stroke="#fff6d0" strokeWidth="4" opacity="0.5" />
          <path
            d="M300 46 L305 57 L317 58 L308 66 L311 78 L300 71 L289 78 L292 66 L283 58 L295 57 Z"
            fill="#8a6420"
          />
        </>
      );
    case 'chart':
      // First chart (finishing the guided first game, D191): an old sea chart, a dotted course to a small island,
      // a compass rose
      return (
        <>
          <rect width="600" height="150" fill="#e9d9b0" />
          <rect x="8" y="8" width="584" height="134" fill="none" stroke="#8a6a44" strokeWidth="2" />
          <rect
            x="14"
            y="14"
            width="572"
            height="122"
            fill="none"
            stroke="#8a6a44"
            strokeWidth="1"
            opacity="0.6"
          />
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              d={`M${60 + i * 60} 14 L${60 + i * 60} 136`}
              stroke="#8a6a44"
              strokeWidth="0.6"
              opacity="0.25"
            />
          ))}
          {[50, 100].map((y) => (
            <path key={y} d={`M14 ${y} L586 ${y}`} stroke="#8a6a44" strokeWidth="0.6" opacity="0.25" />
          ))}
          <path
            d="M70 112 Q150 40 250 84 T420 62"
            fill="none"
            stroke="#b5562d"
            strokeWidth="3"
            strokeDasharray="2 9"
            strokeLinecap="round"
          />
          <path d="M60 104 L80 120 M80 104 L60 120" stroke="#b5562d" strokeWidth="3" strokeLinecap="round" />
          <g transform="translate(450 70)">
            <path
              d="M-46 6 Q-40 -18 -12 -20 Q8 -34 30 -18 Q52 -12 48 6 Q40 22 10 20 Q-20 26 -46 6 Z"
              fill="#9cbf6a"
              stroke="#6b4a2a"
              strokeWidth="2"
            />
            <path d="M-6 -8 L0 -22 L6 -8 Z" fill="#6b4a2a" />
            <circle cx="16" cy="2" r="4" fill="#b5562d" />
          </g>
          <g transform="translate(160 108)" stroke="#6b4a2a" fill="#6b4a2a">
            <circle r="18" fill="none" strokeWidth="1.5" />
            <path d="M0 -26 L5 0 L0 26 L-5 0 Z" strokeWidth="0" />
            <path d="M-26 0 L0 -4 L26 0 L0 4 Z" strokeWidth="0" opacity="0.6" />
            <circle r="2.5" fill="#e9d9b0" strokeWidth="0" />
          </g>
          <text
            x="300"
            y="134"
            textAnchor="middle"
            fontFamily="Fraunces, Georgia, serif"
            fontSize="13"
            fill="#6b4a2a"
            fontStyle="italic"
          >
            here be settlers
          </text>
        </>
      );
    case 'legend':
      return (
        <>
          <rect width="600" height="150" fill={`url(#${g('gold')})`} />
          {Array.from({ length: 9 }, (_, c) =>
            Array.from({ length: 3 }, (_, r) => {
              const x = c * 70 + (r % 2) * 35;
              const y = r * 60 + 15;
              return (
                <path
                  key={`${c}-${r}`}
                  d={`M${x} ${y - 30} L${x + 26} ${y - 15} L${x + 26} ${y + 15} L${x} ${y + 30} L${x - 26} ${y + 15} L${x - 26} ${y - 15} Z`}
                  fill="none"
                  stroke="#fff3c4"
                  strokeWidth="2"
                  opacity="0.35"
                />
              );
            }),
          )}
          <g transform="translate(300 75)" fill="#fff6d8">
            <path d="M0 -30 L8 -10 L30 -10 L12 4 L19 26 L0 13 L-19 26 L-12 4 L-30 -10 L-8 -10 Z" />
          </g>
        </>
      );
  }
}

const GRADS: Record<string, [string, string]> = {
  sky: ['#9fd3e6', '#e9f4f0'],
  dusk: ['#f0a35c', '#fbe3a6'],
  dawn: ['#f6c79a', '#dfeccf'],
  warm: ['#f3b081', '#f8dcc0'],
  mist: ['#b9c4cf', '#e8edf1'],
  night: ['#0d1b2e', '#27405e'],
  storm: ['#2b3440', '#4d5c6b'],
  gold: ['#b8862e', '#f0cf6a'],
};

export function CallingCard({ id, className }: { id: CardId; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const g = (n: string) => `${uid}-${n}`;
  return (
    <svg
      className={className ?? 'calling-card'}
      viewBox="0 0 600 150"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-hidden
    >
      <defs>
        {Object.entries(GRADS).map(([n, [a, b]]) => (
          <linearGradient key={n} id={g(n)} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
        ))}
      </defs>
      {scene(id, g)}
    </svg>
  );
}
