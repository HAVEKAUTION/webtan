/**
 * Watchable turns (M4, owner 2026-11-30): every roll tumbles big in the middle of the table, whoever rolled it,
 * and big moments (a 7, Longest Road, Largest Army) sweep across in a banner. Overlays only: they never block
 * input or delay the game, and they skip themselves when the next one arrives.
 */
import { calmMotion } from './motion';
import { useEffect, useRef, useState } from 'react';
import type { FeedItem } from '../session/types';
import { DieFace } from './icons';
import { playerColor } from './theme';

interface Roll {
  id: number;
  dice: [number, number];
  total: number;
  who: string;
  color: string;
}
interface Moment {
  id: number;
  text: string;
  color: string;
}

/** The newest roll and the newest big moment among fresh events (pure, for tests). */
export function pickShows(
  fresh: FeedItem[],
  names: (p: number) => string,
): { roll: Roll | null; moment: Moment | null } {
  let roll: Roll | null = null;
  let moment: Moment | null = null;
  for (const f of fresh) {
    const e = f.event;
    if (e.type === 'DiceRolled')
      roll = { id: f.id, dice: e.dice, total: e.total, who: names(e.player), color: playerColor(e.player) };
    else if (e.type === 'DiscardRequired')
      moment = { id: f.id, text: 'A 7! The robber stirs', color: '#3a2a1c' };
    else if (e.type === 'AwardChanged' && e.to !== null)
      moment = {
        id: f.id,
        text: `${names(e.to)} takes ${e.award === 'longestRoad' ? 'Longest Road' : 'Largest Army'}!`,
        color: playerColor(e.to),
      };
  }
  return { roll, moment };
}

/** Owner 2026-12-01: a little slower, so the roll can be followed (tumble ~1.2 s, then the result holds). */
const ROLL_MS = 2900;
const MOMENT_MS = 2600;

export function TableShow({
  feed,
  names,
  boardDice = false,
}: {
  feed: FeedItem[];
  names: (p: number) => string;
  /** The 3D board tosses real dice (dice3d.ts): show only the caption, once they have landed. */
  boardDice?: boolean;
}) {
  const [roll, setRoll] = useState<Roll | null>(null);
  const [moment, setMoment] = useState<Moment | null>(null);
  const seen = useRef<number | null>(null);

  useEffect(() => {
    if (!feed.length) return;
    const last = feed[feed.length - 1]!.id;
    if (seen.current === null) {
      seen.current = last; // a loaded game: nothing to replay
      return;
    }
    const fresh = feed.filter((f) => f.id > seen.current!);
    seen.current = last;
    const show = pickShows(fresh, names);
    if (show.roll) setRoll(show.roll);
    if (show.moment) setMoment(show.moment);
  }, [feed, names]);

  useEffect(() => {
    if (!roll) return;
    // dice on the board roll for real (about 2 s) before the caption shows: keep it up a little longer
    const t = setTimeout(() => setRoll(null), boardDice ? ROLL_MS + 1100 : ROLL_MS);
    return () => clearTimeout(t);
  }, [roll, boardDice]);
  useEffect(() => {
    if (!moment) return;
    const t = setTimeout(() => setMoment(null), MOMENT_MS);
    return () => clearTimeout(t);
  }, [moment]);

  return (
    <>
      {roll && <RollShow key={roll.id} roll={roll} boardDice={boardDice && !calmMotion()} />}
      {moment && (
        <div
          key={moment.id}
          className="moment-sweep"
          style={{ ['--mc' as string]: moment.color }}
          aria-live="polite"
        >
          {moment.text}
        </div>
      )}
    </>
  );
}

const TUMBLE_STEPS = 11;

/** Two dice tumbling through random faces, then landing on the roll. */
function RollShow({ roll, boardDice }: { roll: Roll; boardDice: boolean }) {
  const [faces, setFaces] = useState<[number, number]>([1 + ((roll.id * 7) % 6), 1 + ((roll.id * 3) % 6)]);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (!boardDice) return;
    // the board's dice are still rolling: the caption waits until they have settled
    const id = setTimeout(() => setLanded(true), 2000);
    return () => clearTimeout(id);
  }, [boardDice]);
  useEffect(() => {
    if (boardDice) return;
    // Faces change quickly at first, then slow down as the dice settle (about 1.2 s in all).
    let n = 0;
    let id: ReturnType<typeof setTimeout>;
    const step = () => {
      n++;
      if (n >= TUMBLE_STEPS) {
        setFaces(roll.dice);
        setLanded(true);
        return;
      }
      setFaces([1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]);
      id = setTimeout(step, 60 + n * 12);
    };
    id = setTimeout(step, 60);
    return () => clearTimeout(id);
  }, [roll, boardDice]);
  return (
    <div
      className={`roll-show ${landed ? 'landed' : ''} ${boardDice ? 'board-dice' : ''}`}
      style={{ ['--rc' as string]: roll.color }}
      aria-hidden
    >
      {!boardDice && (
        <div className="roll-dice">
          <span className="roll-die a">
            <DieFace value={faces[0]} size={72} />
          </span>
          <span className="roll-die b">
            <DieFace value={faces[1]} size={72} />
          </span>
        </div>
      )}
      <div className="roll-caption" hidden={boardDice && !landed}>
        {roll.who} rolled <b className={roll.total === 7 ? 'seven' : ''}>{roll.total}</b>
      </div>
    </div>
  );
}
