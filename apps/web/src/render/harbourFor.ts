/**
 * Which harbour a bank trade used, so a ship can sail there (shipNav.ts). A 2:1 trade used a harbour for the
 * resource given; a 3:1 trade used an "any" harbour; 4:1 is the plain bank (no ship). When there are several, the
 * one beside the trader's own building is chosen.
 */
import type { GameEvent, PlayerView } from '@webtan/engine';

export function harbourFor(view: PlayerView, e: GameEvent): number | null {
  if (e.type !== 'BankTraded' || e.giveCount >= 4) return null;
  const type = e.giveCount === 2 ? e.give : 'any';
  const ports = view.board.ports.map((p, i) => ({ p, i })).filter(({ p }) => p.type === type);
  const mine = ports.find(({ p }) => p.vertices.some((v) => view.vertices[v]?.owner === e.player));
  return (mine ?? ports[0])?.i ?? null;
}
