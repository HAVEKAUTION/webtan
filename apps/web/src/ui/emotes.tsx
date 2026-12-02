/**
 * Emote pictures (D192): drawn in our own warm, hand-made style, each on a round wooden token so they read as one
 * set. Never emoji (CLAUDE.md). The order and ids live in the protocol (EMOTES).
 */
import type { EmoteId } from '@webtan/protocol';

const INK = '#2a1d12';
const PAPER = '#f8efd5';

export function EmoteArt({ id, size = 48 }: { id: EmoteId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#c99a5b" stroke={INK} strokeWidth="3" />
      <circle cx="32" cy="32" r="24" fill={PAPER} stroke="#8a6a44" strokeWidth="1.5" />
      {art(id)}
    </svg>
  );
}

function art(id: EmoteId) {
  switch (id) {
    case 'ahoy':
      // a pennant on a mast, waving
      return (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M24 48 L24 16" />
          <path d="M24 17 Q34 14 44 20 Q36 24 44 30 Q34 28 24 31 Z" fill="#c0392b" />
          <path d="M18 48 L30 48" />
        </g>
      );
    case 'sheep':
      return (
        <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
          <path
            d="M18 34 Q14 28 20 25 Q21 18 28 20 Q32 15 38 19 Q45 18 45 25 Q50 29 46 34 Q46 40 38 39 Q32 43 26 39 Q18 41 18 34 Z"
            fill="#ffffff"
          />
          <ellipse cx="45" cy="30" rx="5" ry="6" fill="#3b3b3b" />
          <circle cx="46.5" cy="28.5" r="1" fill="#fff" stroke="none" />
          <path d="M25 40 L25 47 M37 40 L37 47" strokeLinecap="round" />
        </g>
      );
    case 'heart':
      return (
        <path
          d="M32 47 Q16 36 17 26 Q18 18 25 18 Q30 18 32 24 Q34 18 39 18 Q46 18 47 26 Q48 36 32 47 Z"
          fill="#d9534f"
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      );
    case 'wow':
      // three bright stars
      return (
        <g stroke={INK} strokeWidth="2" strokeLinejoin="round" fill="#f2c14e">
          <path d="M30 14 L33.5 24 L44 24.5 L35.8 31 L38.8 41 L30 35 L21.2 41 L24.2 31 L16 24.5 L26.5 24 Z" />
          <path d="M45 36 L46.6 40.4 L51 40.6 L47.5 43.4 L48.7 47.8 L45 45.2 L41.3 47.8 L42.5 43.4 L39 40.6 L43.4 40.4 Z" />
          <path d="M19 41 L20.2 44.4 L23.6 44.6 L21 46.7 L21.9 50 L19 48.1 L16.1 50 L17 46.7 L14.4 44.6 L17.8 44.4 Z" />
        </g>
      );
    case 'hmm':
      // an hourglass
      return (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M21 15 L43 15 M21 49 L43 49" />
          <path d="M24 15 Q24 27 32 32 Q24 37 24 49 L40 49 Q40 37 32 32 Q40 27 40 15 Z" fill="#fdf3d8" />
          <path d="M27 44 Q32 39 37 44 L37 47 L27 47 Z" fill="#d8a64a" stroke="none" />
          <path d="M28.5 22 L35.5 22 Q34 27 32 28 Q30 27 28.5 22 Z" fill="#d8a64a" stroke="none" />
        </g>
      );
    case 'sneaky':
      // a hooded figure, only the eyes showing
      return (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M18 50 Q18 22 32 15 Q46 22 46 50 Z" fill="#4a3b5c" />
          <path d="M24 34 Q32 22 40 34 Q40 42 32 44 Q24 42 24 34 Z" fill="#1d1622" />
          <path d="M27 34 L31 35 M33 35 L37 34" stroke="#f2c14e" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 'ohno':
      // a little storm cloud with rain
      return (
        <g stroke={INK} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M19 34 Q14 34 15 28 Q16 23 22 24 Q24 16 32 17 Q39 17 41 23 Q48 22 49 28 Q50 34 44 34 Z"
            fill="#8fa3b5"
          />
          <path d="M23 39 L21 45 M32 39 L30 47 M41 39 L39 45" stroke="#3d78b5" />
        </g>
      );
    case 'gg':
      // a laurel around "GG"
      return (
        <g>
          <path
            d="M18 44 Q12 32 18 20 M46 44 Q52 32 46 20"
            fill="none"
            stroke="#5b8a3c"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {[24, 30, 36, 42].map((y) => (
            <g key={y} fill="#7fae55" stroke={INK} strokeWidth="1">
              <ellipse cx={y < 30 ? 13.5 : 14.5} cy={y} rx="3" ry="1.8" transform={`rotate(-30 14 ${y})`} />
              <ellipse cx={y < 30 ? 50.5 : 49.5} cy={y} rx="3" ry="1.8" transform={`rotate(30 50 ${y})`} />
            </g>
          ))}
          <text
            x="32"
            y="38"
            textAnchor="middle"
            fontFamily="Fraunces, Georgia, serif"
            fontWeight="800"
            fontSize="16"
            fill={INK}
          >
            GG
          </text>
        </g>
      );
  }
}
