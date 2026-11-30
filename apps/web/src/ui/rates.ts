/**
 * Your bank rate for each resource, from the harbours you have built on (RULES §7.1–7.2). Worked out from the
 * public board so the hand can show it on every turn, not just your own. Pure, so it is tested.
 */
import { RESOURCES, type PlayerView, type Resource } from '@webtan/engine';

export function myRates(view: PlayerView, seat: number): Record<Resource, number> {
  let any = false;
  const two = new Set<Resource>();
  view.vertices.forEach((b, v) => {
    if (!b || b.owner !== seat) return;
    const port = view.board.vertexPort[v];
    if (port === 'any') any = true;
    else if (port) two.add(port);
  });
  return Object.fromEntries(RESOURCES.map((r) => [r, two.has(r) ? 2 : any ? 3 : 4])) as Record<
    Resource,
    number
  >;
}
