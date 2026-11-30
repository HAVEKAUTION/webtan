/**
 * The main menu's living background (owner 2026-12-01): a freshly generated island turning slowly in the sea,
 * ships sailing round it and Jimbob fishing off his jetty. Purely decorative: no input reaches it.
 */
import { useEffect, useRef } from 'react';
import { createGame, generateMap, viewFor } from '@webtan/engine';
import { BoardScene } from './scene';

export default function MenuBackdrop() {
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
    const game = createGame({}, generateMap('randomConstrained', seed), seed);
    s.update(viewFor(game, 'spectator'), {}, null, '#ffffff');
    s.setAttract(true);
    const ro = new ResizeObserver(() => s.resize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      s.dispose();
    };
  }, []);
  return <div ref={host} className="menu-backdrop" aria-hidden />;
}
