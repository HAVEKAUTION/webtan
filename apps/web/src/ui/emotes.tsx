/**
 * Emote pictures (D192, D193). Like a card game's mascot emotes, most are one character, the island's sheep, with a
 * different face; a few are props. Drawn in our own warm style, never emoji (CLAUDE.md). Order and ids live in the
 * protocol (EMOTES).
 */
import type { EmoteId } from '@webtan/protocol';

const INK = '#2a1d12';
const WOOL = '#fbf7ee';
const FACE = '#3a3433';

type Eyes = 'open' | 'wide' | 'happy' | 'closed' | 'narrow' | 'sad' | 'hearts';
type Mouth = 'smile' | 'grin' | 'open' | 'flat' | 'frown' | 'o';

/** The sheep: a woolly cloud, a dark face, ears; eyes and mouth make the mood. */
function Sheep({ eyes, mouth, tilt = 0, dy = 0 }: { eyes: Eyes; mouth: Mouth; tilt?: number; dy?: number }) {
  // drawn a little small, then enlarged to fill the token
  return (
    <g transform={`translate(0 ${dy}) translate(32 34) scale(1.16) translate(-32 -34) rotate(${tilt} 32 36)`}>
      {/* wool */}
      <path
        d="M14 34 Q8 28 13 22 Q12 13 21 13 Q25 6 32 9 Q39 6 43 13 Q52 13 51 22 Q56 28 50 34 Q54 42 46 46 Q44 54 36 52 Q32 57 28 52 Q20 54 18 46 Q10 42 14 34 Z"
        fill={WOOL}
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* ears */}
      <ellipse
        cx="17"
        cy="31"
        rx="6"
        ry="3.2"
        fill={FACE}
        stroke={INK}
        strokeWidth="1.6"
        transform="rotate(-24 17 31)"
      />
      <ellipse
        cx="47"
        cy="31"
        rx="6"
        ry="3.2"
        fill={FACE}
        stroke={INK}
        strokeWidth="1.6"
        transform="rotate(24 47 31)"
      />
      {/* face */}
      <path
        d="M22 30 Q22 20 32 20 Q42 20 42 30 L41 40 Q40 49 32 49 Q24 49 23 40 Z"
        fill={FACE}
        stroke={INK}
        strokeWidth="2"
      />
      {/* tuft */}
      <path
        d="M25 22 Q27 16 32 18 Q37 16 39 22 Q35 20 32 22 Q29 20 25 22 Z"
        fill={WOOL}
        stroke={INK}
        strokeWidth="1.4"
      />
      <EyesArt kind={eyes} />
      <MouthArt kind={mouth} />
    </g>
  );
}

function EyesArt({ kind }: { kind: Eyes }) {
  const L = 27.5;
  const R = 36.5;
  const Y = 32;
  switch (kind) {
    case 'open':
      return (
        <g>
          {[L, R].map((x) => (
            <g key={x}>
              <circle cx={x} cy={Y} r="3.4" fill="#fff" />
              <circle cx={x + 0.6} cy={Y + 0.4} r="1.9" fill={INK} />
              <circle cx={x + 1.2} cy={Y - 0.6} r="0.7" fill="#fff" />
            </g>
          ))}
        </g>
      );
    case 'wide':
      return (
        <g>
          {[L, R].map((x) => (
            <g key={x}>
              <circle cx={x} cy={Y - 0.5} r="4.4" fill="#fff" />
              <circle cx={x} cy={Y - 0.5} r="1.6" fill={INK} />
            </g>
          ))}
        </g>
      );
    case 'happy':
      return (
        <path
          d={`M${L - 3} ${Y + 1} Q${L} ${Y - 3} ${L + 3} ${Y + 1} M${R - 3} ${Y + 1} Q${R} ${Y - 3} ${R + 3} ${Y + 1}`}
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
        />
      );
    case 'closed':
      return (
        <path
          d={`M${L - 3} ${Y} Q${L} ${Y + 2.5} ${L + 3} ${Y} M${R - 3} ${Y} Q${R} ${Y + 2.5} ${R + 3} ${Y}`}
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      );
    case 'narrow':
      return (
        <g>
          {[L, R].map((x) => (
            <g key={x}>
              <path
                d={`M${x - 3.4} ${Y - 0.5} L${x + 3.4} ${Y - 0.5} L${x + 2.6} ${Y + 1.8} L${x - 2.6} ${Y + 1.8} Z`}
                fill="#fff"
              />
              <circle cx={x + 1} cy={Y + 0.7} r="1.1" fill={INK} />
            </g>
          ))}
          <path
            d={`M${L - 4} ${Y - 3} L${L + 3} ${Y - 1.5} M${R + 4} ${Y - 3.5} L${R - 3} ${Y - 2}`}
            stroke="#fff"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      );
    case 'sad':
      return (
        <g>
          {[L, R].map((x) => (
            <g key={x}>
              <circle cx={x} cy={Y + 0.5} r="3" fill="#fff" />
              <circle cx={x} cy={Y + 1.4} r="1.7" fill={INK} />
            </g>
          ))}
          <path
            d={`M${L - 3.5} ${Y - 4} L${L + 2.5} ${Y - 5.5} M${R + 3.5} ${Y - 4} L${R - 2.5} ${Y - 5.5}`}
            stroke="#fff"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d={`M${R + 2} ${Y + 4} Q${R + 4} ${Y + 8} ${R + 2} ${Y + 10} Q${R} ${Y + 8} ${R + 2} ${Y + 4} Z`}
            fill="#7ec3f0"
          />
        </g>
      );
    case 'hearts':
      return (
        <g fill="#e2474b">
          {[L, R].map((x) => (
            <path
              key={x}
              d={`M${x} ${Y + 3.5} Q${x - 5} ${Y} ${x - 3.2} ${Y - 2.4} Q${x - 1.4} ${Y - 4} ${x} ${Y - 1.4} Q${x + 1.4} ${Y - 4} ${x + 3.2} ${Y - 2.4} Q${x + 5} ${Y} ${x} ${Y + 3.5} Z`}
            />
          ))}
        </g>
      );
  }
}

function MouthArt({ kind }: { kind: Mouth }) {
  const pink = '#e98a8a';
  switch (kind) {
    case 'smile':
      return (
        <path
          d="M28.5 41 Q32 44.5 35.5 41"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      );
    case 'grin':
      return (
        <path d="M27 40 Q32 48 37 40 Z" fill={pink} stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
      );
    case 'open':
      return <ellipse cx="32" cy="43" rx="3.6" ry="3.4" fill={pink} stroke="#fff" strokeWidth="1.3" />;
    case 'o':
      return <ellipse cx="32" cy="43" rx="2" ry="2.3" fill={pink} stroke="#fff" strokeWidth="1.2" />;
    case 'flat':
      return <path d="M29 42.5 L35 42" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />;
    case 'frown':
      return (
        <path
          d="M28.5 44 Q32 40.5 35.5 44"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      );
  }
}

export function EmoteArt({ id, size = 48 }: { id: EmoteId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="emote-art">
      {art(id)}
    </svg>
  );
}

function art(id: EmoteId) {
  switch (id) {
    case 'ahoy':
      // the sheep waves a little flag
      return (
        <>
          <Sheep eyes="happy" mouth="grin" tilt={-6} dy={2} />
          <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
            <path d="M55 52 L55 12" />
            <path d="M55 13 Q60 11 63 15 Q60 18 63 22 Q59 20 55 23 Z" fill="#c0392b" />
          </g>
        </>
      );
    case 'sheep':
      return <Sheep eyes="closed" mouth="open" tilt={4} />;
    case 'heart':
      return (
        <>
          <Sheep eyes="hearts" mouth="smile" />
          <path
            d="M53 18 Q49 15 50 12 Q51 9.5 53 11.5 Q55 9.5 56 12 Q57 15 53 18 Z"
            fill="#e2474b"
            stroke={INK}
            strokeWidth="1.2"
          />
        </>
      );
    case 'wow':
      return (
        <>
          <Sheep eyes="wide" mouth="o" />
          <g fill="#f2c14e" stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
            <path d="M8 10 L9.6 14 L14 14.4 L10.6 17 L11.8 21.4 L8 19 L4.2 21.4 L5.4 17 L2 14.4 L6.4 14 Z" />
            <path d="M56 6 L57.2 9 L60.4 9.3 L58 11.2 L58.8 14.4 L56 12.6 L53.2 14.4 L54 11.2 L51.6 9.3 L54.8 9 Z" />
          </g>
        </>
      );
    case 'hmm':
      return (
        <>
          <Sheep eyes="narrow" mouth="flat" tilt={-8} />
          <text x="54" y="16" fontFamily="Fraunces, Georgia, serif" fontWeight="800" fontSize="15" fill={INK}>
            ?
          </text>
        </>
      );
    case 'sneaky':
      // a hooded figure, only the eyes showing
      return (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M14 58 Q12 22 32 8 Q52 22 50 58 Z" fill="#4a3b5c" />
          <path d="M21 34 Q32 18 43 34 Q43 45 32 48 Q21 45 21 34 Z" fill="#1d1622" />
          <path d="M25 35 L30 36.5 M34 36.5 L39 35" stroke="#f2c14e" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 58 Q32 52 50 58" fill="none" />
        </g>
      );
    case 'ohno':
      return (
        <>
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
            <path
              d="M40 12 Q37 12 37.5 8.5 Q38.5 5.5 42 6.5 Q44 3 48 4 Q52 4.5 52.5 8 Q56 8 56 11 Q56 13 53 13 Z"
              fill="#8fa3b5"
            />
            <path d="M42 16 L41 19 M47 16 L46 20 M52 16 L51 19" stroke="#3d78b5" />
          </g>
          <Sheep eyes="sad" mouth="frown" />
        </>
      );
    case 'gg':
      // a laurel around "GG"
      return (
        <g>
          <path
            d="M16 50 Q6 34 16 14 M48 50 Q58 34 48 14"
            fill="none"
            stroke="#5b8a3c"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          {[20, 28, 36, 44].map((y) => (
            <g key={y} fill="#7fae55" stroke={INK} strokeWidth="1">
              <ellipse cx={11.5} cy={y} rx="4" ry="2.2" transform={`rotate(-35 11.5 ${y})`} />
              <ellipse cx={52.5} cy={y} rx="4" ry="2.2" transform={`rotate(35 52.5 ${y})`} />
            </g>
          ))}
          <text
            x="32"
            y="40"
            textAnchor="middle"
            fontFamily="Fraunces, Georgia, serif"
            fontWeight="800"
            fontSize="22"
            fill="#f2c14e"
            stroke={INK}
            strokeWidth="2.4"
            paintOrder="stroke"
          >
            GG
          </text>
        </g>
      );
    case 'zzz':
      return (
        <>
          <Sheep eyes="closed" mouth="o" tilt={10} />
          <g fontFamily="Fraunces, Georgia, serif" fontWeight="800" fill="#3d5a8a">
            <text x="48" y="18" fontSize="10">
              z
            </text>
            <text x="53" y="11" fontSize="13">
              Z
            </text>
          </g>
        </>
      );
    case 'dice':
      return (
        <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
          <g transform="rotate(-14 22 36)">
            <rect x="8" y="22" width="28" height="28" rx="6" fill="#fdf3d8" />
            {[
              [15, 29],
              [29, 43],
              [22, 36],
            ].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="2.6" fill={INK} stroke="none" />
            ))}
          </g>
          <g transform="rotate(16 44 28)">
            <rect x="31" y="14" width="26" height="26" rx="6" fill="#fdf3d8" />
            {[
              [37, 20],
              [51, 20],
              [37, 34],
              [51, 34],
            ].map(([x, y]) => (
              <circle key={`${x}${y}`} cx={x} cy={y} r="2.4" fill="#c0392b" stroke="none" />
            ))}
          </g>
          <path d="M6 14 L10 18 M12 8 L14 13" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'trophy':
      return (
        <g stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
          <path d="M18 14 Q8 14 9 23 Q10 31 21 31" fill="none" />
          <path d="M46 14 Q56 14 55 23 Q54 31 43 31" fill="none" />
          <path d="M18 10 L46 10 L45 24 Q43 37 32 38 Q21 37 19 24 Z" fill="#f2c14e" />
          <path d="M28 38 L36 38 L35 46 L29 46 Z" fill="#d8a23a" />
          <rect x="21" y="46" width="22" height="7" rx="2" fill="#8a5a2b" />
          <path d="M26 16 Q25 26 30 32" fill="none" stroke="#fff6" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 'crown':
      return (
        <>
          <Sheep eyes="happy" mouth="smile" dy={5} />
          <g transform="translate(0 -1)">
            <path
              d="M21 14 L24 3 L29 10 L32 1 L35 10 L40 3 L43 14 Z"
              fill="#f2c14e"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="10" r="1.6" fill="#c0392b" />
          </g>
        </>
      );
  }
}
