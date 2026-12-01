/** React wrapper for the 3D board: same props as the SVG Board, plus its own camera buttons. */
import { useEffect, useRef, type ReactNode } from 'react';
import { setHexLocator } from '../ui/flights';
import type { PlayerView } from '@webtan/engine';
import type { BoardTargets, Ghost } from '../ui/Board';
import { CompassIcon } from '../ui/icons';
import { BoardScene } from './scene';
import { harbourFor } from './harbourFor';
import type { FeedItem } from '../session/types';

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
  /** The game's events: a harbour trade sends a ship in (harbourFor.ts). */
  feed?: FeedItem[];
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
  feed,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<BoardScene | null>(null);

  useEffect(() => {
    const el = host.current!;
    const s = new BoardScene(el);
    scene.current = s;
    // dev only: lets the browser console (and automated checks) move the camera
    if (import.meta.env.DEV) (window as unknown as { __webtanScene?: BoardScene }).__webtanScene = s;
    const ro = new ResizeObserver(() => s.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      s.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => setHexLocator((h) => scene.current?.hexScreen(h) ?? null), []);

  // only fresh harbour trades call a ship (a loaded or rejoined game replays nothing)
  const seenFeed = useRef<number | null>(null);
  useEffect(() => {
    if (!feed?.length) return;
    const last = feed[feed.length - 1]!.id;
    const from = seenFeed.current;
    seenFeed.current = last;
    if (from === null) return;
    for (const f of feed) {
      if (f.id <= from) continue;
      const port = harbourFor(view, f.event);
      if (port !== null) scene.current?.callShip(port);
    }
    // the view is read when the trade arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed]);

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
          title="Reset the view (or double-click the open sea)"
          onClick={() => s()?.resetView()}
        >
          <CompassIcon size={34} />
        </button>
        {extra}
      </div>
    </div>
  );
}
