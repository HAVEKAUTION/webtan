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

const COSTS_KEY = 'webtan.costs';
let costsValue: boolean = (() => {
  const v = read(COSTS_KEY);
  if (v !== null) return v === '1';
  // first time: shown where there's room beside your cards, tucked away on phones and small screens
  return typeof matchMedia === 'function' && !matchMedia('(max-width: 1199px), (max-height: 899px)').matches;
})();
const costsListeners = new Set<() => void>();

/** The building costs card (owner 2026-12-03: easy to toggle): a toolbar button shows and hides it, remembered. */
export const costs = {
  get on() {
    return costsValue;
  },
  set(on: boolean) {
    costsValue = on;
    write(COSTS_KEY, on ? '1' : '0');
    for (const l of costsListeners) l();
  },
  subscribe(fn: () => void) {
    costsListeners.add(fn);
    return () => {
      costsListeners.delete(fn);
    };
  },
};
