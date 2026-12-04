/**
 * The XP bar on the finish screen fills from where you were before the game to where you are now (owner
 * 2026-12-05: "animate the xp bar from where you were, to where you're now due to the game, once the finish
 * screen pops up"). Passing a level fills the bar, flashes "Level up!" and starts the next level's bar from empty.
 * Under still motion the bar simply shows where you are now.
 */
import { useEffect, useState } from 'react';
import { levelOf } from '@webtan/protocol/progress';
import { calmMotion } from './motion';

/** XP shown at time t (0..1) of the climb: eases out, so it slows as it arrives. */
export function climbXp(from: number, to: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  const eased = 1 - (1 - k) ** 3;
  return Math.round(from + (to - from) * eased);
}

/** Longer climbs for bigger gains, within reason. */
export function climbMs(gain: number): number {
  return Math.min(2600, 900 + gain * 8);
}

export function XpClimb({ from, to, delayMs = 450 }: { from: number; to: number; delayMs?: number }) {
  const still = calmMotion();
  const jump = still || to <= from;
  const [climbed, setXp] = useState(from);
  const xp = jump ? to : climbed;
  useEffect(() => {
    if (jump) return;
    let raf = 0;
    const dur = climbMs(to - from);
    const start = performance.now() + delayMs;
    const step = (now: number) => {
      const t = (now - start) / dur;
      setXp(climbXp(from, to, t));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to, delayMs, jump]);

  const lv = levelOf(xp);
  const startLevel = levelOf(from).level;
  const gained = xp - from;
  const levelledUp = lv.level > startLevel;
  return (
    <div className="xp-climb">
      <div className="gain-row">
        <b>+{gained} XP</b>
        <span key={lv.level} className={levelledUp ? 'xp-level up' : 'xp-level'}>
          Level {lv.level}
          {levelledUp && ' (level up!)'}
        </span>
      </div>
      <div className="xp-bar climbing" title={`${lv.into} / ${lv.need} XP to the next level`}>
        <i style={{ width: `${(100 * lv.into) / lv.need}%` }} />
      </div>
      <small className="xp-into">
        {lv.into} / {lv.need} XP to level {lv.level + 1}
      </small>
    </div>
  );
}
