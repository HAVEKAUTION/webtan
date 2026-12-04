/**
 * The main menu's living background (owner 2026-12-01): a freshly generated island turning slowly in the sea,
 * ships sailing round it and Jimbob fishing off his jetty. Purely decorative: no input reaches it.
 */
import { useEffect, useRef } from 'react';
import {
  createGame,
  encodeMap,
  generateMap,
  viewFor,
  type BiomeId,
  type MapKind,
  type MapSize,
  type ResolvedMapDef,
} from '@webtan/engine';
import { BoardScene } from './scene';

/**
 * With `biome` / `size` / `kind` it shows that kind of island (New game: a preview of the island you'll get) and
 * makes a new one whenever they change. With `map` (a board code, D212) it shows exactly that board.
 */
export default function MenuBackdrop({
  biome,
  size,
  kind = 'randomConstrained',
  map,
}: { biome?: BiomeId; size?: MapSize; kind?: MapKind; map?: ResolvedMapDef } = {}) {
  const mapKey = map ? encodeMap(map) : '';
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
    const game = createGame({}, map ?? generateMap(kind, seed, { biome, size }), seed);
    s.update(viewFor(game, 'spectator'), {}, null, '#ffffff');
    s.setAttract(true);
    const ro = new ResizeObserver(() => s.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      s.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the board's code stands for the board
  }, [biome, size, kind, mapKey]);
  return <div ref={host} className="menu-backdrop" aria-hidden />;
}
