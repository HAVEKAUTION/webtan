/**
 * The main menu's living background (owner 2026-12-01): a freshly generated island turning slowly in the sea,
 * ships sailing round it and Jimbob fishing off his jetty. Purely decorative: no input reaches it.
 */
import { useEffect, useRef } from 'react';
import { createGame, generateMap, viewFor, type BiomeId, type MapKind, type MapSize } from '@webtan/engine';
import { BoardScene } from './scene';

/**
 * With `biome` / `size` / `kind` it shows that kind of island (New game: a preview of the island you'll get) and
 * makes a new one whenever they change.
 */
export default function MenuBackdrop({
  biome,
  size,
  kind = 'randomConstrained',
}: { biome?: BiomeId; size?: MapSize; kind?: MapKind } = {}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    let s: BoardScene;
    try {
      s = new BoardScene(el);
    } catch {
      return; // no WebGL: the plain menu background stays
    }
    const seed = `menu-${Math.floor(Math.random() * 1e9)}`;
    const game = createGame({}, generateMap(kind, seed, { biome, size }), seed);
    s.update(viewFor(game, 'spectator'), {}, null, '#ffffff');
    s.setAttract(true);
    const ro = new ResizeObserver(() => s.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      s.dispose();
    };
  }, [biome, size, kind]);
  return <div ref={host} className="menu-backdrop" aria-hidden />;
}
