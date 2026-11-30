/** HUD pieces: player panels, hand, dev cards, event log, activity toasts, dice stats, costs card. */
import { useEffect, useRef, useState } from 'react';
import { RESOURCES, type DevCard, type PlayerView, type ResourceCounts } from '@webtan/engine';
import type { FeedItem, SeatInfo } from '../session/types';
import { eventPlayer, eventText } from './eventText';
import { DEV_HELP, DEV_NAME, RESOURCE_COLOR, RESOURCE_ICON, RESOURCE_NAME, playerColor } from './theme';

export function nameFn(seats: SeatInfo[]) {
  return (p: number) => seats[p]?.name ?? `Player ${p + 1}`;
}

export function PlayerPanels({
  view,
  seats,
  mySeat,
}: {
  view: PlayerView;
  seats: SeatInfo[];
  mySeat: number | null;
}) {
  return (
    <div className="players">
      {view.turnOrder.map((id) => {
        const p = view.players[id]!;
        const seat = seats[id]!;
        const active = view.turn.active === id;
        const points = p.totalPoints ?? p.publicPoints;
        return (
          <div
            key={id}
            className={`player ${active ? 'active' : ''} ${seat.connected ? '' : 'offline'}`}
            style={{ borderColor: playerColor(id) }}
          >
            <div className="pname">
              <span className="swatch" style={{ background: playerColor(id) }} />
              {seat.name}
              {seat.kind === 'bot' && ' 🤖'}
              {id === mySeat && <span className="you">you</span>}
              {!seat.connected && <span className="offline-tag">offline</span>}
            </div>
            <div className="pstats">
              <span title="Victory points" className="vp">
                ★ {points}
                {p.totalPoints !== undefined && p.totalPoints !== p.publicPoints && (
                  <small title="Includes hidden Victory Point cards"> ({p.publicPoints} shown)</small>
                )}
              </span>
              <span title="Resource cards">🂠 {p.resourceCount}</span>
              <span title="Development cards">📜 {p.devCardCount}</span>
              <span title="Knights played">⚔ {p.knightsPlayed}</span>
              <span title="Longest road length">🛤 {p.longestRoad}</span>
            </div>
            <div className="awards">
              {view.awards.longestRoad === id && <span className="award">Longest Road +2</span>}
              {view.awards.largestArmy === id && <span className="award">Largest Army +2</span>}
            </div>
            {p.resources && id !== mySeat && <div className="mini-hand">{miniHand(p.resources)}</div>}
          </div>
        );
      })}
    </div>
  );
}

function miniHand(c: ResourceCounts) {
  return RESOURCES.map((r) => (
    <span key={r} className={c[r] ? '' : 'zero'}>
      {RESOURCE_ICON[r]}
      {c[r]}
    </span>
  ));
}

export function Hand({ hand }: { hand: ResourceCounts }) {
  return (
    <div className="hand">
      {RESOURCES.map((r) => (
        <div
          key={r}
          className={`card ${hand[r] ? '' : 'empty'}`}
          style={{ borderColor: RESOURCE_COLOR[r] }}
          title={RESOURCE_NAME[r]}
        >
          <div className="icon">{RESOURCE_ICON[r]}</div>
          <div className="count">{hand[r]}</div>
        </div>
      ))}
    </div>
  );
}

export function DevCards({
  cards,
  fresh,
  playable,
  onPlay,
}: {
  cards: DevCard[];
  fresh: DevCard[];
  playable: Partial<Record<DevCard, boolean>>;
  onPlay: (c: DevCard) => void;
}) {
  if (cards.length + fresh.length === 0) return null;
  const counts = new Map<DevCard, number>();
  for (const c of cards) counts.set(c, (counts.get(c) ?? 0) + 1);
  return (
    <div className="devcards">
      {[...counts].map(([c, n]) => (
        <button key={c} className="dev" disabled={!playable[c]} onClick={() => onPlay(c)} title={DEV_HELP[c]}>
          {DEV_NAME[c]}
          {n > 1 && ` ×${n}`}
        </button>
      ))}
      {fresh.map((c, i) => (
        <span key={`f${i}`} className="dev fresh" title="Bought this turn: playable from your next turn">
          {DEV_NAME[c]} (new)
        </span>
      ))}
    </div>
  );
}

export function EventLog({ feed, names }: { feed: FeedItem[]; names: (p: number) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lines = feed.flatMap((f) => {
    const t = eventText(f.event, names);
    return t ? [{ id: f.id, t, p: eventPlayer(f.event) }] : [];
  });
  const shown = lines.slice(-250);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [shown.length]);
  return (
    <div className="log" ref={ref}>
      {shown.map((l) => (
        <div
          key={l.id}
          className="line"
          style={{ borderLeftColor: l.p === null ? 'transparent' : playerColor(l.p) }}
        >
          {l.t}
        </div>
      ))}
    </div>
  );
}

/** Short-lived toasts for what just happened, so waiting for others isn't dull. */
export function ActivityToasts({ feed, names }: { feed: FeedItem[]; names: (p: number) => string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const recent = feed
    .filter((f) => f.at > now - 4500 && f.event.type !== 'TurnEnded')
    .flatMap((f) => {
      const t = eventText(f.event, names);
      return t ? [{ id: f.id, t, p: eventPlayer(f.event) }] : [];
    })
    .slice(-4);
  return (
    <div className="toasts">
      {recent.map((r) => (
        <div
          key={r.id}
          className="toast"
          style={{ borderLeftColor: r.p === null ? '#999' : playerColor(r.p) }}
        >
          {r.t}
        </div>
      ))}
    </div>
  );
}

export function DiceStats({ rolls }: { rolls: number[] }) {
  const total = rolls.reduce((a, b) => a + b, 0);
  const max = Math.max(
    1,
    ...rolls.slice(2),
    ...Array.from({ length: 11 }, (_, i) => (total * diceWays(i + 2)) / 36),
  );
  return (
    <div className="dice-stats">
      <div className="title">Dice this game ({total} rolls)</div>
      <div className="bars">
        {Array.from({ length: 11 }, (_, i) => {
          const n = i + 2;
          const got = rolls[n] ?? 0;
          const expected = (total * diceWays(n)) / 36;
          return (
            <div
              key={n}
              className="bar"
              title={`${n}: rolled ${got}, expected ${expected.toFixed(1)} (${((diceWays(n) / 36) * 100).toFixed(1)}%)`}
            >
              <div className="fill" style={{ height: `${(got / max) * 100}%` }} />
              <div className="expected" style={{ bottom: `${(expected / max) * 100}%` }} />
              <div className="n">{n}</div>
            </div>
          );
        })}
      </div>
      <div className="legend">bars = rolled · line = expected</div>
    </div>
  );
}

export function CostsCard() {
  const [open, setOpen] = useState(false);
  const rows: [string, Partial<ResourceCounts>, string][] = [
    ['Road', { brick: 1, lumber: 1 }, '0 VP'],
    ['Settlement', { brick: 1, lumber: 1, wool: 1, grain: 1 }, '1 VP'],
    ['City', { ore: 3, grain: 2 }, '2 VP'],
    ['Development card', { ore: 1, wool: 1, grain: 1 }, '?'],
  ];
  return (
    <div className={`costs ${open ? 'open' : ''}`}>
      <button className="costs-tab" onClick={() => setOpen(!open)}>
        {open ? 'Hide costs' : 'Costs'}
      </button>
      {open && (
        <table>
          <tbody>
            {rows.map(([name, cost, vp]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  {RESOURCES.flatMap((r) => Array<string>(cost[r] ?? 0).fill(RESOURCE_ICON[r])).join(' ')}
                </td>
                <td className="vp">{vp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** Ways two dice make n (out of 36). */
function diceWays(n: number): number {
  return n < 2 || n > 12 ? 0 : 6 - Math.abs(7 - n);
}
