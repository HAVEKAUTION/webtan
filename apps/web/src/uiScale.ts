/**
 * Interface size (owner 2026-12-04: "dynamically scale the game to each device, plus a UI scale slider"). The
 * menus and HUD are magnified as layers with CSS zoom (the 3D board is not: it already fills the screen). Two parts:
 *
 * - auto: big screens get a bigger interface, so a 1440p monitor isn't all tiny buttons;
 * - the player's slider, on top of that.
 *
 * Layouts are chosen by the real screen size, so magnifying leaves less room than the layout was made for. Each
 * kind of screen therefore has a limit, set so the magnified layout keeps at least the room of the smallest screen
 * we test that layout at (e2e/layout.spec.ts checks nothing overlaps at the biggest allowed size).
 */

import { costs } from './ui/prefs';

const KEY = 'webtan.uiSize';
export const USER_MIN = 0.85;
export const USER_MAX = 1.4;

/** Bigger interface on bigger screens: 1 up to about 1440x860, growing to 1.4 on a 4K-class screen. */
export function autoScale(w: number, h: number): number {
  return Math.min(1.4, Math.max(1, Math.min(w / 1440, h / 860)));
}

/** The most this screen can magnify before its layout runs out of room. */
export function maxScale(w: number, h: number, costsCard = false): number {
  if (h <= 520) return Math.max(1, Math.min(w / 760, h / 360)); // phone held sideways
  if (w <= 700) return Math.max(1, Math.min(w / 360, h / 600)); // phone
  // tablet, laptop, monitor: the tool rail needs the height, and the building costs card under it needs more
  return Math.max(1, Math.min(w / 1100, h / (costsCard ? 900 : 760)));
}

export function effectiveScale(w: number, h: number, user: number, costsCard = false): number {
  const u = Math.min(USER_MAX, Math.max(USER_MIN, user));
  return Math.round(Math.min(maxScale(w, h, costsCard), autoScale(w, h) * u) * 100) / 100;
}

function readUser(): number {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isFinite(v) && v > 0 ? v : 1;
  } catch {
    return 1;
  }
}

let user = typeof window === 'undefined' ? 1 : readUser();
let zoom = 1;
const listeners = new Set<() => void>();

function update() {
  if (typeof window === 'undefined') return;
  zoom = effectiveScale(window.innerWidth, window.innerHeight, user, costs.on);
  document.documentElement.style.setProperty('--ui-zoom', String(zoom));
  for (const l of listeners) l();
}

/** The player's interface size (the slider). */
export const uiSize = {
  get user() {
    return user;
  },
  /** What's applied right now (auto x slider, within this screen's limit). */
  get zoom() {
    return zoom;
  },
  set(v: number) {
    user = Math.min(USER_MAX, Math.max(USER_MIN, v));
    try {
      localStorage.setItem(KEY, String(user));
    } catch {
      /* private mode: lasts this visit */
    }
    update();
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

/** Start following the screen size (main.tsx). */
export function installUiScale() {
  update();
  window.addEventListener('resize', update);
  costs.subscribe(update);
}
