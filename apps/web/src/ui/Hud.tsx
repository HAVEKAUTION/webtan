/**
 * HUD pieces (layout after the owner's reference: banners on top, icon rail on the left, hand at the bottom,
 * dice and actions bottom-right, costs card bottom-left). Shows little by default; details on demand.
 */
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { RESOURCES, type DevCard, type PlayerView, type ResourceCounts } from '@webtan/engine';
import type { FeedItem, SeatInfo } from '../session/types';
import { eventPlayer, eventText, isToastWorthy } from './eventText';
import {
  BotIcon,
  CardBackIcon,
  CityIcon,
  DevCardIcon,
  KnightIcon,
  LargestArmyIcon,
  LongestRoadIcon,
  ResourceIcon,
  RoadIcon,
  ScrollIcon,
  SettlementIcon,
  StarIcon,
} from './icons';
import { RichText } from './RichText';
import { eventDeltas, sumDeltas } from './deltas';
import { DEV_HELP, DEV_NAME, RESOURCE_COLOR, RESOURCE_NAME, playerColor, playerInk } from './theme';

export function nameFn(seats: SeatInfo[]) {
  return (p: number) => seats[p]?.name ?? `Player ${p + 1}`;
}

// ---------------------------------------------------------------- player banners

const STATS = ['cards', 'devCards', 'road', 'knights'] as const;
type Stat = (typeof STATS)[number];
const STAT_LABEL: Record<Stat, string> = {
  cards: 'Resource cards in hand',
  devCards: 'Development cards in hand',
  road: 'Longest road length',
  knights: 'Knights played',
};

function StatIcon({ stat }: { stat: Stat }) {
  if (stat === 'cards') return <CardBackIcon size={20} />;
  if (stat === 'devCards') return <ScrollIcon size={20} />;
  if (stat === 'road') return <RoadIcon size={20} />;
  return <KnightIcon size={20} />;
}

const MOMENT_MS = 4500;
const DELTA_MS = 3200;

export function PlayerBanners({
  view,
  seats,
  mySeat,
  feed,
  names,
}: {
  view: PlayerView;
  seats: SeatInfo[];
  mySeat: number | null;
  feed: FeedItem[];
  names: (p: number) => string;
}) {
  const [stat, setStat] = useState<Stat>('cards');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, []);
  // Recent activity, shown under the banner of the player it is about.
  const fresh = feed.filter((f) => f.at > now - MOMENT_MS);
  const deltas = sumDeltas(fresh.filter((f) => f.at > now - DELTA_MS).flatMap((f) => eventDeltas(f.event)));
  const moments = new Map<number, { id: number; text: string }>();
  for (const f of fresh) {
    if (!isToastWorthy(f.event)) continue;
    const p = eventPlayer(f.event);
    const text = eventText(f.event, names);
    if (p !== null && text) moments.set(p, { id: f.id, text });
  }
  const next = () => setStat(STATS[(STATS.indexOf(stat) + 1) % STATS.length]!);
  return (
    <div className="banners">
      {view.turnOrder.map((id) => {
        const p = view.players[id]!;
        const seat = seats[id]!;
        const active = view.turn.active === id;
        const value =
          stat === 'cards'
            ? p.resourceCount
            : stat === 'devCards'
              ? p.devCardCount
              : stat === 'road'
                ? p.longestRoad
                : p.knightsPlayed;
        const points = id === mySeat && p.totalPoints !== undefined ? p.totalPoints : p.publicPoints;
        return (
          <div
            key={id}
            className={`banner ${active ? 'active' : ''} ${seat.connected ? '' : 'offline'}`}
            style={{ ['--pc' as string]: playerColor(id), ['--pi' as string]: playerInk(id) }}
          >
            <div className="emblem" title={`${points} victory points`}>
              <StarIcon size={44} />
              <span className="emblem-vp">{points}</span>
            </div>
            <div className="banner-body">
              <div className="banner-name">
                {seat.kind === 'bot' && <BotIcon size={16} />}
                <span>{seat.name}</span>
                {id === mySeat && <span className="you">you</span>}
                {!seat.connected && <span className="offline-tag">away</span>}
              </div>
              <div className="banner-row">
                <button
                  className="stat"
                  onClick={next}
                  title={`${STAT_LABEL[stat]} (click to show something else)`}
                >
                  <StatIcon stat={stat} />
                  <b>{value}</b>
                </button>
                {view.awards.longestRoad === id && (
                  <span title="Longest Road (+2)">
                    <LongestRoadIcon size={22} />
                  </span>
                )}
                {view.awards.largestArmy === id && (
                  <span title="Largest Army (+2)">
                    <LargestArmyIcon size={22} />
                  </span>
                )}
              </div>
            </div>
            <div className="banner-feed">
              {deltas.get(id) && (
                <div className="deltas" key={`d${fresh.length}`}>
                  {deltas.get(id)!.map((d) => (
                    <span key={d.key} className={`delta ${d.n > 0 ? 'plus' : 'minus'}`}>
                      {d.n > 0 ? '+' : '−'}
                      {Math.abs(d.n)}
                      {d.key === 'card' ? (
                        <CardBackIcon size={16} />
                      ) : (
                        <ResourceIcon resource={d.key} size={16} />
                      )}
                    </span>
                  ))}
                </div>
              )}
              {moments.get(id) && (
                <div className="moment" key={moments.get(id)!.id}>
                  <RichText text={moments.get(id)!.text} size={16} />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- your hand

export function HandBar({
  hand,
  cards,
  fresh,
  playable,
  onPlay,
}: {
  hand: ResourceCounts;
  cards: DevCard[];
  fresh: DevCard[];
  playable: Partial<Record<DevCard, boolean>>;
  onPlay: (c: DevCard) => void;
}) {
  const counts = new Map<DevCard, number>();
  for (const c of cards) counts.set(c, (counts.get(c) ?? 0) + 1);
  return (
    <div className="handbar">
      {RESOURCES.map((r) => (
        <div
          key={r}
          className={`rcard ${hand[r] ? '' : 'empty'}`}
          style={{ ['--rc' as string]: RESOURCE_COLOR[r] }}
          title={RESOURCE_NAME[r]}
        >
          <ResourceIcon resource={r} size={38} />
          <span className="rcount">{hand[r]}</span>
        </div>
      ))}
      {(counts.size > 0 || fresh.length > 0) && <div className="hand-divider" />}
      {[...counts].map(([c, n]) => (
        <button
          key={c}
          className="dcard"
          disabled={!playable[c]}
          onClick={() => onPlay(c)}
          title={`${DEV_NAME[c]}: ${DEV_HELP[c]}`}
        >
          <DevCardIcon card={c} size={30} />
          <span className="dname">{DEV_NAME[c]}</span>
          {n > 1 && <span className="rcount">{n}</span>}
        </button>
      ))}
      {fresh.map((c, i) => (
        <div
          key={`f${i}`}
          className="dcard fresh"
          title={`${DEV_NAME[c]}: bought this turn, playable from your next turn`}
        >
          <DevCardIcon card={c} size={30} />
          <span className="dname">New</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- log, toasts, stats

export function EventLog({ feed, names }: { feed: FeedItem[]; names: (p: number) => string }) {
  const ref = useRef<HTMLDivElement>(null);
  const lines = feed.flatMap((f) => {
    const t = eventText(f.event, names);
    return t ? [{ id: f.id, t, p: eventPlayer(f.event), turn: f.event.type === 'TurnStarted' }] : [];
  });
  const shown = lines.slice(-300);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [shown.length]);
  return (
    <div className="log" ref={ref}>
      {shown.map((l) =>
        l.turn ? (
          <div key={l.id} className="log-turn" style={{ color: l.p === null ? undefined : playerColor(l.p) }}>
            {l.t}
          </div>
        ) : (
          <div
            key={l.id}
            className="line"
            style={{ borderLeftColor: l.p === null ? 'transparent' : playerColor(l.p) }}
          >
            <RichText text={l.t} />
          </div>
        ),
      )}
    </div>
  );
}

/** Short-lived notes about what just happened, so waiting for others isn't dull. */
export function ActivityToasts({ feed, names }: { feed: FeedItem[]; names: (p: number) => string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const recent = feed
    .filter((f) => f.at > now - 4000 && isToastWorthy(f.event))
    .flatMap((f) => {
      const t = eventText(f.event, names);
      return t ? [{ id: f.id, t, p: eventPlayer(f.event) }] : [];
    })
    .slice(-3);
  return (
    <div className="toasts">
      {recent.map((r) => (
        <div
          key={r.id}
          className="toast"
          style={{ borderLeftColor: r.p === null ? '#999' : playerColor(r.p) }}
        >
          <RichText text={r.t} />
        </div>
      ))}
    </div>
  );
}

/** Ways two dice make n (out of 36). */
function diceWays(n: number): number {
  return n < 2 || n > 12 ? 0 : 6 - Math.abs(7 - n);
}

export function DiceStats({
  rolls: all,
  rollsBy,
  names,
}: {
  rolls: number[];
  rollsBy: number[][];
  names: (p: number) => string;
}) {
  const [who, setWho] = useState<number | null>(null);
  const rolls = who === null ? all : (rollsBy[who] ?? all);
  const total = rolls.reduce((a, b) => a + b, 0);
  const sevens = rolls[7] ?? 0;
  const max = Math.max(
    1,
    ...rolls.slice(2),
    ...Array.from({ length: 11 }, (_, i) => (total * diceWays(i + 2)) / 36),
  );
  return (
    <div className="dice-stats">
      <div className="panel-title">Dice rolls</div>
      <div className="ds-tabs">
        <button className={who === null ? 'on' : ''} onClick={() => setWho(null)}>
          Whole game
        </button>
        {rollsBy.map((_, p) => (
          <button
            key={p}
            className={who === p ? 'on' : ''}
            style={{ ['--pc' as string]: playerColor(p) }}
            onClick={() => setWho(p)}
          >
            {names(p)}
          </button>
        ))}
      </div>
      <div className="ds-summary">
        {total} {total === 1 ? 'roll' : 'rolls'} · {sevens} {sevens === 1 ? 'seven' : 'sevens'}
      </div>
      <div className="bars">
        {Array.from({ length: 11 }, (_, i) => {
          const n = i + 2;
          const got = rolls[n] ?? 0;
          const expected = (total * diceWays(n)) / 36;
          return (
            <div
              key={n}
              className="bar"
              title={`${n}: rolled ${got} times, expected about ${expected.toFixed(1)} (${((diceWays(n) / 36) * 100).toFixed(1)}%)`}
            >
              <div className="fill" style={{ height: `${(got / max) * 100}%` }} />
              <div className="expected" style={{ bottom: `${(expected / max) * 100}%` }} />
              <div className="n">{n}</div>
            </div>
          );
        })}
      </div>
      <div className="legend">bars: rolled · line: expected</div>
    </div>
  );
}

// ---------------------------------------------------------------- costs card

const COST_ROWS: { name: string; icon: ReactElement; cost: Partial<ResourceCounts>; vp: string }[] = [
  { name: 'Road', icon: <RoadIcon size={22} />, cost: { lumber: 1, brick: 1 }, vp: '' },
  {
    name: 'Settlement',
    icon: <SettlementIcon size={22} />,
    cost: { lumber: 1, brick: 1, wool: 1, grain: 1 },
    vp: '1',
  },
  { name: 'City', icon: <CityIcon size={22} />, cost: { grain: 2, ore: 3 }, vp: '2' },
  { name: 'Development', icon: <ScrollIcon size={22} />, cost: { wool: 1, grain: 1, ore: 1 }, vp: '?' },
];

export function CostsCard() {
  // Phones start with the card folded into a small tab (tap to open), so it never covers the hand.
  const [small, setSmall] = useState(() => matchMedia('(max-width: 700px), (max-height: 520px)').matches);
  return (
    <div
      className={`costs-card ${small ? 'small' : ''}`}
      onClick={() => setSmall(!small)}
      title={small ? 'Show building costs' : 'Click to tuck away'}
    >
      <div className="costs-title">Building costs</div>
      {!small &&
        COST_ROWS.map((row) => (
          <div key={row.name} className="cost-row">
            <span className="cost-piece">{row.icon}</span>
            <span className="cost-name">{row.name}</span>
            <span className="cost-res">
              {RESOURCES.flatMap((r) =>
                Array.from({ length: row.cost[r] ?? 0 }, (_, k) => (
                  <ResourceIcon key={`${r}${k}`} resource={r} size={20} />
                )),
              )}
            </span>
            <span className="cost-vp">{row.vp && `${row.vp}★`}</span>
          </div>
        ))}
    </div>
  );
}
