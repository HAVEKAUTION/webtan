/**
 * Emote pictures (D192, D193). Like a card game's mascot emotes, most are one character, the island's sheep, with a
 * different face; a few are props. Drawn in our own warm style, never emoji (CLAUDE.md). Order and ids live in the
 * protocol (EMOTES).
 */
import type { EmoteId } from '@webtan/protocol';
import type { ReactNode } from 'react';

const INK = '#2a1d12';
const WOOL = '#fbf7ee';
const FACE = '#3a3433';

type Eyes = 'open' | 'wide' | 'happy' | 'closed' | 'narrow' | 'sad' | 'hearts';
type Mouth = 'smile' | 'grin' | 'open' | 'flat' | 'frown' | 'o';

const WOOL_SHADE = '#e6dbc3';
const MUZZLE = '#544a48';

/**
 * The sheep (redrawn 2026-12-05, audit 02 item 6), after a black-faced breed like the Suffolk: a long face that
 * narrows to a soft nose with nostrils, long ears held out sideways and a little down, a woolly fringe on the
 * forehead, and the fleece of the body behind. Eyes and mouth make the mood.
 */
function Sheep({ eyes, mouth, tilt = 0, dy = 0 }: { eyes: Eyes; mouth: Mouth; tilt?: number; dy?: number }) {
  return (
    <g className="e-body">
      <g transform={`translate(0 ${dy}) rotate(${tilt} 32 38)`}>
        {/* the fleece of the body */}
        <path
          d="M12 40 Q6 34 10 27 Q8 18 16 15 Q18 7 27 7 Q32 3 37 7 Q46 7 48 15 Q56 18 54 27 Q58 34 52 40 Q58 46 55 53 Q56 59 47 59.5 Q42 63 35 60.5 Q32 62.5 29 60.5 Q22 63 17 59.5 Q8 59 9 53 Q6 46 12 40 Z"
          fill={WOOL}
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 51 Q15 56 22 55 Q32 60 42 55 Q49 56 53.5 51 Q55 57 47 58.2 Q42 61.4 35 59.2 Q32 61.2 29 59.2 Q22 61.4 17 58.2 Q9 57 10.5 51 Z"
          fill={WOOL_SHADE}
        />
        {/* curls in the fleece */}
        <path
          d="M12 33 q2 -2 4 0 M49 31 q2 -2 4 0 M13 47 q2 -2 4 0 M47 46 q2 -2 4 0 M11 24 q2 -2 4 0 M50 22 q-2 -2 -4 0"
          fill="none"
          stroke={WOOL_SHADE}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* ears, out to the sides and a little down */}
        {[1, -1].map((side) => (
          <g key={side} transform={side < 0 ? 'translate(64 0) scale(-1 1)' : undefined}>
            <path
              d="M22 25 Q11 20 4 28 Q11 33.5 22 31 Z"
              fill={FACE}
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M20 26.6 Q13 24 8.4 28.2 Q13.5 30.6 20 29.4 Z" fill="#c98585" />
          </g>
        ))}
        {/* the long face, narrowing to the nose */}
        <path
          d="M20 24 Q20 15.5 32 15.5 Q44 15.5 44 24 Q44 33 40.5 42 Q38.5 54.5 32 54.5 Q25.5 54.5 23.5 42 Q20 33 20 24 Z"
          fill={FACE}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M24 22 Q22.6 30 25.6 38"
          fill="none"
          stroke="#ffffff1f"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="32" cy="47.5" rx="7" ry="6" fill={MUZZLE} />
        {/* nostrils */}
        <path
          d="M28.4 45.6 Q29.6 44 31 46.2 M35.6 45.6 Q34.4 44 33 46.2"
          fill="none"
          stroke="#1c1615"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        {/* the woolly fringe on the forehead */}
        <path
          d="M18.5 22 Q15.5 15 21.5 13 Q23.5 7 29.5 9 Q32.5 5 36.5 9 Q42.5 8 42.5 13.5 Q48 16 45.5 22 Q41.5 19 37.5 21 Q33 17.5 30 20.6 Q25 18 18.5 22 Z"
          fill={WOOL}
          stroke={INK}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <EyesArt kind={eyes} />
        <g transform="translate(0 7.5)">
          <MouthArt kind={mouth} />
        </g>
      </g>
    </g>
  );
}

function EyesArt({ kind }: { kind: Eyes }) {
  const L = 26.8;
  const R = 37.2;
  const Y = 29.5;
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

/**
 * The islanders (owner 2026-12-05: emotes by biome): one person per kind of island, same face and build, told
 * apart by hat, clothes and tool. Drawn in this file's sheep style: thick ink outline, flat warm colours.
 */
const SKIN = '#e9b48a';
const CHEEK = '#e48a7a';

function Islander({
  shirt,
  skin = SKIN,
  beard,
  wink = false,
  children,
  hat,
  detail,
}: {
  shirt: string;
  skin?: string;
  beard?: string;
  wink?: boolean;
  /** drawn behind the person (tools held over the shoulder) */
  children?: ReactNode;
  /** drawn on top of the head */
  hat?: ReactNode;
  /** drawn over the shirt (straps, checks) */
  detail?: ReactNode;
}) {
  return (
    <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      {children}
      {/* shoulders */}
      <path d="M11 64 Q11 47 32 45 Q53 47 53 64 Z" fill={shirt} />
      {detail}
      {/* neck */}
      <path d="M27 41 L27 47 Q32 50 37 47 L37 41 Z" fill={skin} strokeWidth="1.8" />
      {/* ears and head */}
      <circle cx="19.6" cy="31" r="3.2" fill={skin} strokeWidth="1.8" />
      <circle cx="44.4" cy="31" r="3.2" fill={skin} strokeWidth="1.8" />
      <circle cx="32" cy="30" r="12.6" fill={skin} />
      {beard && (
        <path
          d="M20.5 31 Q21 45 32 46 Q43 45 43.5 31 Q41 37 37 37.5 Q32 35.5 27 37.5 Q23 37 20.5 31 Z"
          fill={beard}
        />
      )}
      {/* cheeks, eyes, smile */}
      <g stroke="none">
        <ellipse cx="24.4" cy="34.4" rx="2.4" ry="1.5" fill={CHEEK} opacity="0.7" />
        <ellipse cx="39.6" cy="34.4" rx="2.4" ry="1.5" fill={CHEEK} opacity="0.7" />
        <ellipse cx="27.4" cy="30" rx="1.7" ry="2.2" fill={INK} />
        {!wink && <ellipse cx="36.6" cy="30" rx="1.7" ry="2.2" fill={INK} />}
        <circle cx="28" cy="29.2" r="0.6" fill="#fff" />
        {!wink && <circle cx="37.2" cy="29.2" r="0.6" fill="#fff" />}
      </g>
      {wink && <path d="M34.6 30.6 Q36.6 28.6 38.6 30.6" fill="none" strokeWidth="1.8" />}
      <path d="M28 36 Q32 39.6 36 36" fill={beard ? '#7a2f2a' : 'none'} strokeWidth="1.8" />
      {hat}
    </g>
  );
}

function islander(id: 'farmer' | 'shepherd' | 'lumberjack' | 'miner' | 'brickmaker' | 'nomad') {
  switch (id) {
    case 'nomad':
      // the desert traveller: a sun wrap with goggles pushed up, a scarf, a staff with a lantern
      return (
        <Islander
          shirt="#e3c9a0"
          detail={<path d="M19 51 Q32 57 45 51 L46 47.4 Q32 53 18 47.4 Z" fill="#c0603a" strokeWidth="1.8" />}
          hat={
            <g>
              <path
                d="M18.4 31 Q16.4 9.6 32 9.4 Q47.6 9.6 45.6 31 Q44 21.6 32 21 Q20 21.6 18.4 31 Z"
                fill="#d9b77a"
              />
              <path d="M20 19 Q32 15 44 19" fill="none" stroke="#5a3a22" strokeWidth="2" />
              <circle cx="27" cy="17.6" r="3.6" fill="#7fc4d0" strokeWidth="1.8" />
              <circle cx="37" cy="17.6" r="3.6" fill="#7fc4d0" strokeWidth="1.8" />
              <path d="M25.6 16.4 L27.4 15.4 M35.6 16.4 L37.4 15.4" stroke="#fff" strokeWidth="1.2" />
            </g>
          }
        >
          <path d="M11 64 L15 12" fill="none" stroke="#8a5a2b" strokeWidth="3.2" />
          <g className="e-swing">
            <path d="M15 12 L9 14 L9 19" fill="none" strokeWidth="1.6" />
            <rect x="4.6" y="19" width="8.8" height="11" rx="2.4" fill="#f6d36a" />
            <path d="M4.6 22.6 L13.4 22.6 M4.6 26.6 L13.4 26.6" strokeWidth="1.4" />
          </g>
        </Islander>
      );
    case 'farmer':
      // straw hat, overalls, a sheaf of wheat and a stalk to chew
      return (
        <Islander
          shirt="#f4ebd0"
          detail={
            <g strokeWidth="1.8">
              <path d="M21 64 L21 54 Q32 51 43 54 L43 64 Z" fill="#3f6fb0" />
              <path d="M21 55 L18 47.4 M43 55 L46 47.4" fill="none" stroke="#3f6fb0" strokeWidth="3.4" />
              <circle cx="24.4" cy="56.6" r="1.4" fill="#f2c14e" strokeWidth="1" />
              <circle cx="39.6" cy="56.6" r="1.4" fill="#f2c14e" strokeWidth="1" />
            </g>
          }
          hat={
            <g>
              <path d="M10 23 Q32 15 54 23 Q48 27 32 26 Q16 27 10 23 Z" fill="#e8c35a" />
              <path d="M20 22 Q20 9 32 9 Q44 9 44 22 Q32 25 20 22 Z" fill="#f0d278" />
              <path d="M20.6 19 Q32 22 43.4 19" fill="none" stroke="#c0392b" strokeWidth="3" />
              <path d="M37 37 L48 41" fill="none" strokeWidth="1.6" stroke="#c99a2e" />
            </g>
          }
        >
          {/* sheaf of wheat behind the right shoulder */}
          <g className="e-sway" strokeWidth="1.6">
            <path d="M49 62 L56 18" fill="none" stroke="#b8892a" strokeWidth="2.4" />
            <path d="M45 62 L50 22" fill="none" stroke="#b8892a" strokeWidth="2.4" />
            {[0, 1, 2, 3].map((i) => (
              <g key={i} fill="#f2c14e">
                <ellipse
                  cx={56.5 - i * 0.6}
                  cy={17 + i * 4.2}
                  rx="2.4"
                  ry="3.4"
                  transform={`rotate(-20 ${56.5 - i * 0.6} ${17 + i * 4.2})`}
                />
                <ellipse
                  cx={50.5 - i * 0.5}
                  cy={21 + i * 4.2}
                  rx="2.2"
                  ry="3.2"
                  transform={`rotate(18 ${50.5 - i * 0.5} ${21 + i * 4.2})`}
                />
              </g>
            ))}
          </g>
        </Islander>
      );
    case 'shepherd':
      // a felt hat, a green cloak, the crook, and a lamb peeking in
      return (
        <>
          <Islander
            shirt="#5f8a3e"
            hat={
              <g>
                <path d="M13 22 Q32 16 51 22 Q46 25 32 24.5 Q18 25 13 22 Z" fill="#7a5a3a" />
                <path d="M21 21 Q22 10 32 10 Q42 10 43 21 Q32 23 21 21 Z" fill="#8f6b45" />
                <path d="M21.4 18.5 Q32 21 42.6 18.5" fill="none" stroke="#3a2a1c" strokeWidth="2.4" />
              </g>
            }
          >
            <path d="M10 64 L10 18 Q10 8 17 8 Q23 8 23 15" fill="none" stroke="#8a5a2b" strokeWidth="3.4" />
          </Islander>
          {/* lamb at the bottom right */}
          <g className="e-hop" stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <path
              d="M44 60 Q40 56 44 52 Q44 47 49 47 Q52 43 56 46 Q61 46 61 51 Q64 55 60 59 Q57 63 52 61 Q47 64 44 60 Z"
              fill={WOOL}
            />
            <ellipse cx="51.5" cy="55" rx="4" ry="4.8" fill={FACE} />
            <circle cx="50" cy="54" r="0.9" fill="#fff" stroke="none" />
            <circle cx="53" cy="54" r="0.9" fill="#fff" stroke="none" />
          </g>
        </>
      );
    case 'lumberjack':
      // red check shirt, knitted cap, big beard, axe over the shoulder
      return (
        <Islander
          shirt="#b8322e"
          beard="#7a4a26"
          detail={
            <g stroke="#6e1c1a" strokeWidth="2.2" opacity="0.8">
              <path
                d="M22 47.6 L22 64 M32 45.4 L32 64 M42 47.6 L42 64 M13 54 L51 54 M11.6 60 L52.4 60"
                fill="none"
              />
            </g>
          }
          wink
          hat={
            <g>
              <path d="M19.6 25 Q19 11 32 10.5 Q45 11 44.4 25 Z" fill="#2f5a7a" />
              <path d="M19 25 L45 25 L45 21 L19 21 Z" fill="#244864" />
              <circle cx="32" cy="9.4" r="3" fill="#e9e1cf" />
            </g>
          }
        >
          <g className="e-chop">
            <path d="M49 62 L56 18" fill="none" stroke="#9a6a3e" strokeWidth="3.4" />
            <path d="M53 15 Q63 13 63 23 Q58 22 55.5 26 Z" fill="#c9ced4" />
          </g>
        </Islander>
      );
    case 'miner':
      // hard hat with a lamp, sooty cheek, pickaxe
      return (
        <Islander
          shirt="#6b6f78"
          hat={
            <g>
              <path d="M18.4 25 Q18 11 32 10.5 Q46 11 45.6 25 Z" fill="#f2c14e" />
              <path d="M16 25 L48 25 L48 22 L16 22 Z" fill="#d8a23a" />
              <path d="M32 10.8 L32 22" fill="none" strokeWidth="1.6" />
              <rect x="27.5" y="13" width="9" height="7" rx="2.4" fill="#fff6c8" />
              <ellipse cx="40.6" cy="37" rx="2.6" ry="1.4" fill="#4a4648" stroke="none" opacity="0.55" />
            </g>
          }
        >
          <g className="e-chop">
            <path d="M48 63 L56 22" fill="none" stroke="#8a5a2b" strokeWidth="3.2" />
            <path d="M45 22 Q55 14 64 22 Q55 19 45 22 Z" fill="#9aa0a8" />
          </g>
        </Islander>
      );
    case 'brickmaker':
      // flat cap, leather apron, trowel and a brick
      return (
        <>
          <Islander
            shirt="#d8c08a"
            hat={
              <g>
                <path d="M19.4 23 Q19 12 32 11.5 Q45 12 44.6 23 Z" fill="#8a6a4a" />
                <path d="M20 23 Q34 19 50 24 Q44 27 32 25.5 Q24 25.4 20 23 Z" fill="#76583b" />
              </g>
            }
          />
          {/* apron bib */}
          <path d="M24 64 L24 52 Q32 50 40 52 L40 64 Z" fill="#9a6a3e" stroke={INK} strokeWidth="2" />
          {/* brick and trowel at the bottom corners */}
          <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
            <path d="M3 52 L17 49 L19 57 L5 60 Z" fill="#c4683f" />
            <path d="M5 60 L3 52 L1 54 L2.6 61.4 Z" fill="#9a4a2a" />
            <g className="e-tap">
              <path d="M48 47 L61 41 L60 50 Z" fill="#c9ced4" />
              <path d="M53 47 L49 58" fill="none" stroke="#8a5a2b" strokeWidth="3.2" />
            </g>
          </g>
        </>
      );
  }
}

/** `animate`: the emote's own little loop (the axe chops, the zzz float up...), as when it pops over a banner. */
export function EmoteArt({
  id,
  size = 48,
  animate = false,
}: {
  id: EmoteId;
  size?: number;
  animate?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={animate ? 'emote-art animate' : 'emote-art'}
    >
      {art(id)}
    </svg>
  );
}

function art(id: EmoteId) {
  switch (id) {
    case 'farmer':
    case 'shepherd':
    case 'lumberjack':
    case 'miner':
    case 'brickmaker':
    case 'nomad':
      return islander(id);
    case 'ahoy':
      // the sheep waves a little flag
      return (
        <>
          <Sheep eyes="happy" mouth="grin" tilt={-6} dy={2} />
          <g className="e-flag" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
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
            className="e-pulse"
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
          <g className="e-twinkle" fill="#f2c14e" stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
            <path d="M8 10 L9.6 14 L14 14.4 L10.6 17 L11.8 21.4 L8 19 L4.2 21.4 L5.4 17 L2 14.4 L6.4 14 Z" />
            <path d="M56 6 L57.2 9 L60.4 9.3 L58 11.2 L58.8 14.4 L56 12.6 L53.2 14.4 L54 11.2 L51.6 9.3 L54.8 9 Z" />
          </g>
        </>
      );
    case 'hmm':
      return (
        <>
          <Sheep eyes="narrow" mouth="flat" tilt={-8} />
          <text
            className="e-float"
            x="54"
            y="16"
            fontFamily="Fraunces, Georgia, serif"
            fontWeight="800"
            fontSize="15"
            fill={INK}
          >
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
          <path
            className="e-blink"
            d="M25 35 L30 36.5 M34 36.5 L39 35"
            stroke="#f2c14e"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M14 58 Q32 52 50 58" fill="none" />
        </g>
      );
    case 'ohno':
      return (
        <>
          <g className="e-rain" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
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
            className="e-pulse"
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
          <g className="e-float" fontFamily="Fraunces, Georgia, serif" fontWeight="800" fill="#3d5a8a">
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
          <g className="e-tumble">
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
          </g>
          <g className="e-tumble2">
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
          </g>
          <path d="M6 14 L10 18 M12 8 L14 13" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'trophy':
      return (
        <g className="e-hop" stroke={INK} strokeWidth="2.4" strokeLinejoin="round">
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
          <Sheep eyes="happy" mouth="smile" dy={2.5} />
          <g className="e-hop">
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
          </g>
        </>
      );
  }
}
