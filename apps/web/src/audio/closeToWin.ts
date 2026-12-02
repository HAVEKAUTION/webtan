/**
 * Build alerts (owner 2026-12-03: "almost like an AoE alert, letting you know someone has gotten closer to
 * winning"). Each road, settlement and city already has its own sound; on top of that, a horn and a short message
 * when another player first reaches two points from victory (8 of 10). Public points only, so it never gives away
 * hidden victory cards.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayerView } from '@webtan/engine';
import { sound } from './sound';

/** Players (not you) who have just reached `target - 2` public points or more since `before`. */
export function nowCloseToWin(
  before: number[] | null,
  now: number[],
  target: number,
  me: number | null,
): number[] {
  if (!before) return [];
  const line = target - 2;
  return now.flatMap((p, i) => (i !== me && p >= line && (before[i] ?? 0) < line ? [i] : []));
}

/** The alert text to show for a few seconds (null when none), and the horn when it fires. */
export function useCloseToWin(view: PlayerView | undefined, me: number | null, name: (p: number) => string) {
  const before = useRef<number[] | null>(null);
  const [text, setText] = useState<string | null>(null);
  const points = view?.players.map((p) => p.publicPoints).join(',');
  useEffect(() => {
    if (!view || view.winner !== null) return;
    const now = view.players.map((p) => p.publicPoints);
    const close = nowCloseToWin(before.current, now, view.config.victoryPoints, me);
    before.current = now;
    if (!close.length) return;
    sound.play('alert');
    setText(close.map((p) => `${name(p)} has ${now[p]} points`).join(', ') + ': close to winning!');
    const t = setTimeout(() => setText(null), 4000);
    return () => clearTimeout(t);
    // only when someone's points change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);
  return text;
}
