/**
 * Small preferences that several screens show and change (owner 2026-12-01: tips on/off from the game or from
 * Settings). Each is a tiny store so every checkbox stays in step.
 */
const TIPS_KEY = 'webtan.tips';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: lasts this visit */
  }
}

let tipsValue = read(TIPS_KEY) !== '0';
const tipsListeners = new Set<() => void>();

/** Beginner tips (and the "where you can't build" marks): on until switched off. */
export const tips = {
  get on() {
    return tipsValue;
  },
  set(on: boolean) {
    tipsValue = on;
    write(TIPS_KEY, on ? '1' : '0');
    for (const l of tipsListeners) l();
  },
  subscribe(fn: () => void) {
    tipsListeners.add(fn);
    return () => {
      tipsListeners.delete(fn);
    };
  },
};
