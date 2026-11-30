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
  /** Explain mode: any tile clicked, legal or not. */
  onTile?: (h: number) => void;
  onMiss?: (spot: { kind: 'vertex' | 'edge'; id: number }) => void;
  ghost?: Ghost | null;
  /** Extra buttons under the camera controls (the 2D/3D switch). */
  extra?: ReactNode;
}

export default function Board3D({
  view,
  targets,
  activeColor,
  onVertex,
  onEdge,
  onHex,
  onVictim,
  onTile,
  onMiss,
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
    scene.current?.setHandlers({ onVertex, onEdge, onHex, onVictim, onTile, onMiss });
  }, [onVertex, onEdge, onHex, onVictim, onTile, onMiss]);

  useEffect(() => {
    scene.current?.update(view, targets, ghost ?? null, activeColor);
  }, [view, targets, ghost, activeColor]);

  // + and - zoom from the keyboard too (not while typing in a box)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') scene.current?.zoomBy(1.25);
      else if (e.key === '-' || e.key === '_') scene.current?.zoomBy(1 / 1.25);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const stop = (e: React.PointerEvent) => e.stopPropagation();
  const s = () => scene.current;
  return (
    <div className="board3d" ref={host}>
      <div className="camera-controls" onPointerDown={stop}>
        <button
          className="camera-reset"
          data-help="compass"
          title="Reset the view (or double-click the sea)"
          onClick={() => s()?.resetView()}
        >
          <CompassIcon size={34} />
        </button>
        <button
          className="zoom-btn"
          title="Zoom in (+)"
          aria-label="Zoom in"
          onClick={() => s()?.zoomBy(1.35)}
        >
          +
        </button>
        <button
          className="zoom-btn"
          title="Zoom out (-)"
          aria-label="Zoom out"
          onClick={() => s()?.zoomBy(1 / 1.35)}
        >
          −
        </button>
        {extra}
      </div>
    </div>
  );
}
