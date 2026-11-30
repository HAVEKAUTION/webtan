/** React wrapper for the 3D board: same props as the SVG Board, plus its own camera buttons. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { PlayerView } from '@webtan/engine';
import type { BoardTargets, Ghost } from '../ui/Board';
import { CompassIcon } from '../ui/icons';
import { BoardScene } from './scene';

interface Props {
  view: PlayerView;
  targets: BoardTargets;
  activeColor: string;
  onVertex?: (v: number) => void;
  onEdge?: (e: number) => void;
  onHex?: (h: number) => void;
  onVictim?: (p: number) => void;
  ghost?: Ghost | null;
  /** Extra buttons under the camera controls (the 2D/3D switch). */
  extra?: ReactNode;
}

const stroke = {
  fill: 'none',
  stroke: '#3a2a1c',
  strokeWidth: 2.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export default function Board3D({
  view,
  targets,
  activeColor,
  onVertex,
  onEdge,
  onHex,
  onVictim,
  ghost,
  extra,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BoardScene | null>(null);

  useEffect(() => {
    const el = host.current!;
    const s = new BoardScene(el);
    scene.current = s;
    const ro = new ResizeObserver(() => s.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      s.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.setHandlers({ onVertex, onEdge, onHex, onVictim });
  }, [onVertex, onEdge, onHex, onVictim]);

  useEffect(() => {
    scene.current?.update(view, targets, ghost ?? null, activeColor);
  }, [view, targets, ghost, activeColor]);

  const stop = (e: React.PointerEvent) => e.stopPropagation();
  const s = () => scene.current;
  return (
    <div className="board3d" ref={host}>
      <div className="camera-controls" onPointerDown={stop}>
        <button
          className="camera-reset"
          title="Reset the view (or double-click the sea)"
          onClick={() => s()?.resetView()}
        >
          <CompassIcon size={34} />
        </button>
        <button title="Zoom in" onClick={() => s()?.zoomBy(1.25)}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path d="M 12 5 V 19 M 5 12 H 19" {...stroke} />
          </svg>
        </button>
        <button title="Zoom out" onClick={() => s()?.zoomBy(0.8)}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path d="M 5 12 H 19" {...stroke} />
          </svg>
        </button>
        <button title="Tilt the table (or drag with the right mouse button)" onClick={() => s()?.tiltStep()}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path d="M 3 17 L 12 9 L 21 17 M 6 20 H 18" {...stroke} />
          </svg>
        </button>
        <button title="Turn the table (or twist with two fingers)" onClick={() => s()?.turnStep()}>
          <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
            <path d="M 19 12 A 7 7 0 1 1 16 6.2 M 16 2 V 6.5 H 20.5" {...stroke} />
          </svg>
        </button>
        {extra}
      </div>
    </div>
  );
}
