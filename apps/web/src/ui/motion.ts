/**
 * Motion setting (owner 2026-12-01: "the ocean isn't animating on mobile"). Many phones have the system's
 * Reduce Motion switched on, which stilled the whole board (D99) without the player knowing why. Now it is a
 * choice in Settings: full (default since owner 2026-12-02: "I don't like motion not being full by default"),
 * follow the device, or always still.
 */
export type MotionChoice = 'auto' | 'full' | 'still';
const KEY = 'webtan.motion';

/** Pure rule, tested: is the board still? */
export function isStill(choice: MotionChoice, systemReduce: boolean): boolean {
  return choice === 'still' || (choice === 'auto' && systemReduce);
}

const system = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let choice: MotionChoice = read();
const listeners = new Set<() => void>();

function read(): MotionChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'auto' || v === 'still' ? v : 'full';
  } catch {
    return 'full';
  }
}

function apply() {
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('calm', calmMotion());
  for (const l of listeners) l();
}

export const motion = {
  get choice() {
    return choice;
  },
  /** The device itself asks for less motion. */
  get systemReduce() {
    return system?.matches ?? false;
  },
  set(c: MotionChoice) {
    choice = c;
    try {
      localStorage.setItem(KEY, c);
    } catch {
      /* private mode: the choice lasts this visit */
    }
    apply();
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

/** True while the board should hold still (read every frame, so a change applies at once). */
export function calmMotion(): boolean {
  return isStill(choice, system?.matches ?? false);
}

system?.addEventListener?.('change', apply);
apply();
