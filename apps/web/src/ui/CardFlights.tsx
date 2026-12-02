/**
 * Animates every card that changes hands (cardMoves.ts, D141): trades, steals, discards, payments, Year of Plenty,
 * Monopoly, development cards. Between a player's banner and the middle of the table (the bank). Purely visual:
 * driven by fresh events, never delays the game, off with still motion.
 */
import { useEffect, useRef, useState } from 'react';
import type { FeedItem } from '../session/types';
import { movesFor, type Place } from './cardMoves';
import { FlyingCard, type Pt } from './flights';
import { CardBackIcon, ResourceIcon } from './icons';
import { calmMotion } from './motion';
import type { Resource } from '@webtan/engine';

const FLY_MS = 1000; // was 700: "slightly too quick" (owner 2026-12-02)
const STAGGER_MS = 130;

function placeAt(p: Place): Pt | null {
  if (p === 'bank') return { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
  const el = document.querySelector(`.banner[data-seat="${p}"] .emblem`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

type Live = { id: string; from: Pt; to: Pt; delay: number; card: Resource | null };

export function CardMoves({ feed }: { feed: FeedItem[] }) {
  const seen = useRef<number | null>(null);
  const [live, setLive] = useState<Live[]>([]);

  useEffect(() => {
    if (!feed.length) return;
    const last = feed[feed.length - 1]!.id;
    if (seen.current === null) {
      seen.current = last; // a loaded game: nothing to replay
      return;
    }
    const fresh = feed.filter((f) => f.id > seen.current! && f.at > 0);
    seen.current = last;
    if (calmMotion()) return;
    const items: Live[] = [];
    for (const f of fresh)
      movesFor(f.event).forEach((m, i) => {
        const from = placeAt(m.from);
        const to = placeAt(m.to);
        if (from && to)
          items.push({ id: `${f.id}:${i}`, from, to, card: m.card, delay: items.length * STAGGER_MS });
      });
    if (!items.length) return;
    setLive((now) => [...now, ...items]);
    const ids = new Set(items.map((i) => i.id));
    const end = setTimeout(
      () => setLive((now) => now.filter((x) => !ids.has(x.id))),
      FLY_MS + items.length * STAGGER_MS + 100,
    );
    return () => clearTimeout(end);
  }, [feed]);

  if (!live.length) return null;
  return (
    <div className="flights" aria-hidden>
      {live.map((f) => (
        <FlyingCard key={f.id} from={f.from} to={f.to} delay={f.delay} ms={FLY_MS}>
          {f.card ? <ResourceIcon resource={f.card} size={28} /> : <CardBackIcon size={28} />}
        </FlyingCard>
      ))}
    </div>
  );
}
