/**
 * Table camera for the board (owner request), for mouse, trackpad and touch:
 *   mouse:  left-drag pans, wheel zooms towards the cursor, right-drag tilts (up/down) and turns (left/right)
 *   touch:  one finger pans, two fingers pinch to zoom, twist to turn and move together to pan
 *   any:    on-screen buttons zoom, tilt and turn (trackpads without a right button, phones); compass resets
 * Uses CSS 3D transforms, so the board stays clickable at any angle.
 */
import { useRef, useState, type ReactNode } from 'react';
import { CompassIcon } from './icons';

interface Cam {
  x: number;
  y: number;
  zoom: number;
  tilt: number;
  turn: number;
}

const HOME: Cam = { x: 0, y: 0, zoom: 1, tilt: 0, turn: 0 };
const DRAG_THRESHOLD = 6;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 4;
const TILT_MAX = 60;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Pt {
  x: number;
  y: number;
}
interface Gesture {
  /** Pointers down, by id, at their latest positions. */
  pts: Map<number, Pt>;
  button: number;
  start: Cam;
  /** One-pointer drag start. */
  s0: Pt;
  /** Two-pointer start: midpoint, distance, angle. */
  mid0: Pt | null;
  dist0: number;
  ang0: number;
  moved: boolean;
}

export function Camera({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  const [cam, setCam] = useState<Cam>(HOME);
  const g = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const ref = useRef<HTMLDivElement>(null);

  const centre = (): Pt => {
    const r = ref.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 0, y: 0 };
  };

  /** Zoom by factor k keeping the screen point p fixed. */
  const zoomAt = (c: Cam, k: number, p: Pt): Cam => {
    const o = centre();
    const zoom = clamp(c.zoom * k, ZOOM_MIN, ZOOM_MAX);
    const kk = zoom / c.zoom;
    const cx = p.x - o.x;
    const cy = p.y - o.y;
    return { ...c, zoom, x: cx - (cx - c.x) * kk, y: cy - (cy - c.y) * kk };
  };

  const twoFinger = (pts: Map<number, Pt>) => {
    const [a, b] = [...pts.values()] as [Pt, Pt];
    return {
      mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
      ang: Math.atan2(b.y - a.y, b.x - a.x),
    };
  };

  const begin = (gs: Gesture, c: Cam) => {
    gs.start = c;
    if (gs.pts.size >= 2) {
      const t = twoFinger(gs.pts);
      gs.mid0 = t.mid;
      gs.dist0 = t.dist;
      gs.ang0 = t.ang;
    } else {
      const p = [...gs.pts.values()][0]!;
      gs.s0 = { ...p };
      gs.mid0 = null;
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    const gs: Gesture = g.current ?? {
      pts: new Map(),
      button: e.button,
      start: cam,
      s0: { x: e.clientX, y: e.clientY },
      mid0: null,
      dist0: 1,
      ang0: 0,
      moved: false,
    };
    gs.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gs.pts.size === 1) {
      gs.button = e.button;
      gs.moved = false;
      suppressClick.current = false;
    } else {
      // A second finger turns the drag into a pinch; capture so we keep getting both.
      gs.moved = true;
      for (const id of gs.pts.keys()) {
        try {
          ref.current?.setPointerCapture(id);
        } catch {
          /* pointer already gone */
        }
      }
    }
    g.current = gs;
    begin(gs, cam);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const gs = g.current;
    if (!gs || !gs.pts.has(e.pointerId)) return;
    gs.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gs.pts.size >= 2 && gs.mid0) {
      const t = twoFinger(gs.pts);
      let c: Cam = {
        ...gs.start,
        x: gs.start.x + (t.mid.x - gs.mid0.x),
        y: gs.start.y + (t.mid.y - gs.mid0.y),
        turn: gs.start.turn + ((t.ang - gs.ang0) * 180) / Math.PI,
      };
      c = zoomAt(c, t.dist / gs.dist0, t.mid);
      setCam(c);
      return;
    }
    const dx = e.clientX - gs.s0.x;
    const dy = e.clientY - gs.s0.y;
    if (!gs.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      gs.moved = true;
      // Capture only once it is really a drag, so ordinary clicks still reach the board.
      ref.current?.setPointerCapture(e.pointerId);
    }
    if (gs.button === 2) {
      setCam({
        ...gs.start,
        turn: gs.start.turn + dx * 0.35,
        tilt: clamp(gs.start.tilt + dy * 0.3, 0, TILT_MAX),
      });
    } else {
      setCam({ ...gs.start, x: gs.start.x + dx, y: gs.start.y + dy });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const gs = g.current;
    if (!gs || !gs.pts.has(e.pointerId)) return;
    gs.pts.delete(e.pointerId);
    if (gs.moved) suppressClick.current = true;
    if (gs.pts.size === 0) {
      g.current = null;
      return;
    }
    // Lifting one of two fingers: carry on panning with the remaining one from here.
    begin(gs, cam);
  };

  const onWheel = (e: React.WheelEvent) => {
    // Trackpad pinch arrives as ctrl+wheel; both zoom.
    const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    setCam((c) => zoomAt(c, k, { x: e.clientX, y: e.clientY }));
  };

  const nudge = (f: (c: Cam) => Cam) => setCam((c) => f(c));
  const changed = cam.x !== 0 || cam.y !== 0 || cam.zoom !== 1 || cam.tilt !== 0 || cam.turn !== 0;
  const stop = (e: React.PointerEvent) => e.stopPropagation();

  return (
    <div
      ref={ref}
      className="camera-viewport"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onContextMenu={(e) => e.preventDefault()}
      onDoubleClick={(e) => {
        if (e.target === e.currentTarget) setCam(HOME);
      }}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          e.stopPropagation();
          e.preventDefault();
          suppressClick.current = false;
        }
      }}
    >
      <div
        className="camera"
        style={{
          transform: `translate(${cam.x}px, ${cam.y}px) rotateX(${cam.tilt}deg) rotateZ(${cam.turn}deg) scale(${cam.zoom})`,
        }}
      >
        {children}
      </div>
      <div className="camera-controls" onPointerDown={stop}>
        <button
          className={`camera-reset ${changed ? '' : 'idle'}`}
          title="Reset the view"
          onClick={() => setCam(HOME)}
        >
          <CompassIcon size={34} style={{ transform: `rotate(${cam.turn}deg)` }} />
        </button>
        <button title="Zoom in" onClick={() => nudge((c) => zoomAt(c, 1.25, centre()))}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path
              d="M 12 5 V 19 M 5 12 H 19"
              fill="none"
              stroke="#3a2a1c"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button title="Zoom out" onClick={() => nudge((c) => zoomAt(c, 0.8, centre()))}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path
              d="M 5 12 H 19"
              fill="none"
              stroke="#3a2a1c"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          title="Tilt the table"
          onClick={() =>
            nudge((c) => ({ ...c, tilt: c.tilt >= TILT_MAX ? 0 : Math.min(TILT_MAX, c.tilt + 20) }))
          }
        >
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path
              d="M 3 17 L 12 9 L 21 17 M 6 20 H 18"
              fill="none"
              stroke="#3a2a1c"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button title="Turn the table" onClick={() => nudge((c) => ({ ...c, turn: c.turn + 30 }))}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path
              d="M 19 12 A 7 7 0 1 1 16 6.2 M 16 2 V 6.5 H 20.5"
              fill="none"
              stroke="#3a2a1c"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {extra}
      </div>
    </div>
  );
}
