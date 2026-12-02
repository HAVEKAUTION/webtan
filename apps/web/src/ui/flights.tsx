/**
 * Resource cards fly from the producing tile to the player's banner after a roll (owner 2026-12-01: so you can
 * see who got what). Purely visual: driven by fresh events, never delays the game, skipped with calm motion.
 * The board that is showing (3D or flat) registers how to find a tile on screen.
 */
import { Expiring } from './expiring';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TERRAIN_RESOURCE, type GameEvent, type PlayerView, type Resource } from '@webtan/engine';
import type { FeedItem } from '../session/types';
import { ResourceIcon } from './icons';
import { calmMotion } from './motion';

export type Pt = { x: number; y: number };
let locateHex: ((hex: number) => Pt | null) | null = null;

/** The showing board says where a tile's centre is on screen (client pixels); null when it is not showing. */
export function setHexLocator(fn: (hex: number) => Pt | null): () => void {
  locateHex = fn;
  return () => {
    if (locateHex === fn) locateHex = null;
  };
}

export interface Flight {
  hex: number;
  player: number;
  resource: Resource;
}

/**
 * Who got what from which tile for a roll: every tile with the rolled number (not under the robber) pays each
 * building around it, if that player was paid that resource at all (a short bank pays nobody, RULES §5.2).
 */
export function flightsFor(view: PlayerView, total: number, produced: GameEvent[]): Flight[] {
  const paid = new Set<string>();
  for (const e of produced)
    if (e.type === 'ResourcesProduced')
      for (const [r, n] of Object.entries(e.resources)) if (n > 0) paid.add(`${e.player}:${r}`);
  const out: Flight[] = [];
  view.board.hexes.forEach((hex, h) => {
    if (hex.number !== total || view.robberHex === h) return;
    const resource = TERRAIN_RESOURCE[hex.terrain];
    if (!resource) return;
    for (const v of view.board.topology.hexVertices[h]!) {
      const b = view.vertices[v];
      if (!b || !paid.has(`${b.owner}:${resource}`)) continue;
      for (let k = 0; k < (b.kind === 'city' ? 2 : 1); k++) out.push({ hex: h, player: b.owner, resource });
    }
  });
  return out;
}

/** Wait for the dice to land (TableShow tumbles about 1.2 s) before the cards fly. */
const AFTER_DICE_MS = 1300;
const FLY_MS = 950;

type Live = Flight & { id: string; from: Pt; to: Pt; delay: number };

export function ResourceFlights({ feed, view }: { feed: FeedItem[]; view: PlayerView }) {
  const seen = useRef<number | null>(null);
  const [live, setLive] = useState<Live[]>([]);
  const [shown] = useState(() => new Expiring<Live>(setLive));
  useEffect(() => () => shown.dispose(), [shown]);

  useEffect(() => {
    if (!feed.length) return;
    const last = feed[feed.length - 1]!.id;
    if (seen.current === null) {
      seen.current = last; // a loaded game: nothing to replay
      return;
    }
    const fresh = feed.filter((f) => f.id > seen.current! && f.at > 0);
    seen.current = last;
    const roll = fresh.find((f) => f.event.type === 'DiceRolled');
    if (!roll || roll.event.type !== 'DiceRolled' || roll.event.total === 7 || calmMotion()) return;
    const flights = flightsFor(
      view,
      roll.event.total,
      fresh.map((f) => f.event),
    );
    if (!flights.length) return;
    const batch = () => {
      const items: Live[] = [];
      flights.forEach((f, i) => {
        const from = locateHex?.(f.hex);
        const el = document.querySelector(`.banner[data-seat="${f.player}"] .emblem`);
        if (!from || !el) return;
        const r = el.getBoundingClientRect();
        items.push({
          ...f,
          id: `${roll.id}:${i}`,
          from,
          to: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
          delay: i * 90,
        });
      });
      return items;
    };
    shown.add(batch, FLY_MS + flights.length * 90 + 100, AFTER_DICE_MS);
    // only fresh events start flights; the view is read at that moment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed]);

  if (!live.length) return null;
  return (
    <div className="flights" aria-hidden>
      {live.map((f) => (
        <FlyingCard key={f.id} from={f.from} to={f.to} delay={f.delay} rise>
          <ResourceIcon resource={f.resource} size={30} />
        </FlyingCard>
      ))}
    </div>
  );
}

/**
 * One card flying from one screen point to another. `rise`: up out of a tile first (production); otherwise a
 * plain arc (trades, steals, payments).
 */
export function FlyingCard({
  from,
  to,
  delay,
  rise = false,
  ms = FLY_MS,
  children,
}: {
  from: Pt;
  to: Pt;
  delay: number;
  rise?: boolean;
  ms?: number;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0 },
        rise
          ? { transform: 'translate(-50%, -110%) scale(1.15)', opacity: 1, offset: 0.2 }
          : { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.12 },
        {
          transform: `translate(calc(-50% + ${dx * 0.55}px), calc(-50% + ${dy * 0.45 - 40}px)) scale(1)`,
          opacity: 1,
          offset: 0.6,
        },
        // fully gone at the end: a card that's somehow left on screen can never show (owner 2026-12-03)
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)`, opacity: 0 },
      ],
      { duration: ms, delay, easing: 'ease-in-out', fill: 'both' },
    );
  }, [from, to, delay, rise, ms]);
  return (
    <div ref={ref} className="flying-card" style={{ left: from.x, top: from.y }}>
      {children}
    </div>
  );
}
