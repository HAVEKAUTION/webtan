/**
 * Table camera for the board (owner request): left-drag pans, mouse wheel zooms (towards the cursor),
 * right-drag tilts (up/down) and turns (left/right) the table. Double-click empty space or the compass resets.
 * Uses CSS 3D transforms, so the board stays clickable at any angle. The M4 Three.js view will keep these controls.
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
const DRAG_THRESHOLD = 5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function Camera({ children }: { children: ReactNode }) {
  const [cam, setCam] = useState<Cam>(HOME);
  const drag = useRef<{
    id: number;
    button: number;
    sx: number;
    sy: number;
    start: Cam;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const ref = useRef<HTMLDivElement>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    drag.current = {
      id: e.pointerId,
      button: e.button,
      sx: e.clientX,
      sy: e.clientY,
      start: cam,
      moved: false,
    };
    suppressClick.current = false;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      d.moved = true;
      // Capture only once it is really a drag, so ordinary clicks still reach the board.
      ref.current?.setPointerCapture(e.pointerId);
    }
    if (d.button === 0) {
      setCam({ ...d.start, x: d.start.x + dx, y: d.start.y + dy });
    } else {
      setCam({ ...d.start, turn: d.start.turn + dx * 0.35, tilt: clamp(d.start.tilt + dy * 0.3, 0, 60) });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) suppressClick.current = true;
    drag.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Cursor position relative to the viewport centre (the camera's origin).
    const cx = e.clientX - rect.left - rect.width / 2;
    const cy = e.clientY - rect.top - rect.height / 2;
    setCam((c) => {
      const zoom = clamp(c.zoom * Math.exp(-e.deltaY * 0.0015), 0.5, 3.5);
      const k = zoom / c.zoom;
      return { ...c, zoom, x: cx - (cx - c.x) * k, y: cy - (cy - c.y) * k };
    });
  };

  const changed = cam.x !== 0 || cam.y !== 0 || cam.zoom !== 1 || cam.tilt !== 0 || cam.turn !== 0;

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
      <button
        className={`camera-reset ${changed ? '' : 'idle'}`}
        title="Reset the view (drag to move, wheel to zoom, right-drag to tilt and turn)"
        onClick={() => setCam(HOME)}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <CompassIcon size={34} style={{ transform: `rotate(${cam.turn}deg)` }} />
      </button>
    </div>
  );
}
