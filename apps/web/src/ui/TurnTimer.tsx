/**
 * Turn timer visuals (owner 2026-11-30): a ring that drains around the Roll / End turn button, and a small dial
 * beside the status line so everyone sees how long the current player has. Green, then amber, then red.
 */
import { useEffect, useState, type ReactNode } from 'react';
import type { Snapshot } from '../session/types';

type Clock = Snapshot['clock'];

/** Fraction of time left (1 → 0) and whole seconds left; re-renders a few times a second while running. */
function useRemaining(clock: Clock): { frac: number; secs: number } | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!clock) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [clock]);
  if (!clock) return null;
  const left = Math.max(0, clock.deadline - now);
  return { frac: clock.ms > 0 ? Math.min(1, left / clock.ms) : 0, secs: Math.ceil(left / 1000) };
}

function tone(frac: number, secs: number, banking = false) {
  if (banking) return secs <= 10 ? '#e0452f' : '#5aa0d8'; // blue: spending the time bank
  return secs <= 10 ? '#e0452f' : frac < 0.4 ? '#f0a830' : '#7cc46a';
}

/** Wraps a pill-shaped button with a draining outline. */
export function ClockRing({ clock, children }: { clock: Clock; children: ReactNode }) {
  const r = useRemaining(clock);
  return (
    <span className={`clock-wrap ${r && r.secs <= 10 ? 'urgent' : ''}`}>
      {children}
      {r && (
        <svg className="clock-ring" aria-hidden preserveAspectRatio="none" viewBox="0 0 100 40">
          <rect
            x="1.5"
            y="1.5"
            width="97"
            height="37"
            rx="18.5"
            pathLength={100}
            strokeDasharray={`${r.frac * 100} 100`}
            stroke={tone(r.frac, r.secs, clock?.banking)}
          />
        </svg>
      )}
    </span>
  );
}

/** A small dial with the seconds left, for the status line. */
export function ClockDial({ clock }: { clock: Clock }) {
  const r = useRemaining(clock);
  if (!r) return null;
  const c = tone(r.frac, r.secs, clock?.banking);
  return (
    <span
      className={`clock-dial ${clock?.banking ? 'banking' : ''}`}
      data-help="timer"
      title={
        clock?.banking
          ? 'Turn time is up: now spending the time bank (spare time for the whole game)'
          : 'Time left for this step'
      }
      style={{ background: `conic-gradient(${c} ${r.frac * 360}deg, #0000 0)` }}
    >
      <span>{r.secs}</span>
    </span>
  );
}
