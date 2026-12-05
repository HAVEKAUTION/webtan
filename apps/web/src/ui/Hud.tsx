/**
 * HUD pieces (layout after the owner's reference: banners on top, icon rail on the left, hand at the bottom,
 * dice and actions bottom-right, costs card bottom-left). Shows little by default; details on demand.
 */
import { costs } from './prefs';
import { PlatformIcon } from './PlatformIcon';
import { useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { ExplainingContext } from './explain';
import { RESOURCES, type DevCard, type PlayerView, type ResourceCounts } from '@webtan/engine';
import type { ChatLine, FeedItem, SeatInfo } from '../session/types';
import { Speech } from './QuickChat';
import { eventPlayer, eventText, isToastWorthy } from './eventText';
import {
  BotIcon,
  CardBackIcon,
  ChatIcon,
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
import { deltaBursts } from './deltas';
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
  speech,
  onChat,
  chatOpen,
  onMute,
}: {
  view: PlayerView;
  seats: SeatInfo[];
  mySeat: number | null;
  feed: FeedItem[];
  names: (p: number) => string;
  /** Quick chat (D193): what each seat is saying now, shown out of its banner. */
  speech?: Map<number, ChatLine>;
  /** Opens the chat panel from the badge on your own banner. */
  onChat?: () => void;
  chatOpen?: boolean;
  onMute?: (seat: number) => void;
}) {
  const [stat, setStat] = useState<Stat>('cards');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, []);
  // Recent activity, shown under the banner of the player it is about.
  const fresh = feed.filter((f) => f.at > now - MOMENT_MS);
  const deltas = deltaBursts(fresh, now, DELTA_MS);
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
            data-help={`player:${id}`}
            data-seat={id}
            style={{ ['--pc' as string]: playerColor(id), ['--pi' as string]: playerInk(id) }}
          >
            <div
              className="emblem"
              title={`${points} victory points${view.handicap?.[id] ? `, needs ${view.config.victoryPoints + view.handicap[id]} to win (the first seat's bid)` : ''}`}
            >
              <StarIcon size={44} />
              <span className="emblem-vp">{points}</span>
              {!!view.handicap?.[id] && <span className="emblem-bid">+{view.handicap[id]}</span>}
            </div>
            <div className="banner-body">
              <div className="banner-name">
                {seat.kind === 'bot' && <BotIcon size={16} />}
                <span>
                  {seat.kind === 'bot' && / bot$/.test(seat.name) ? (
                    <>
                      {seat.name.slice(0, -4)}
                      <span className="bot-suffix"> bot</span>
                    </>
                  ) : (
                    seat.name
                  )}
                </span>
                <PlatformIcon platform={seat.platform} phone={seat.phone} size={13} />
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
            {id === mySeat && onChat && (
              <button
                className={`banner-chat ${chatOpen ? 'on' : ''}`}
                onClick={onChat}
                aria-label="Quick chat and emotes"
                aria-expanded={chatOpen}
                title="Quick chat and emotes"
              >
                <ChatIcon size={18} />
              </button>
            )}
            <div className="banner-feed">
              {speech?.get(id) && (
                <Speech
                  line={speech.get(id)!}
                  onMute={id !== mySeat && onMute ? () => onMute(id) : undefined}
                />
              )}
              {deltas.get(id) && (
                <div className="deltas" key={`d${deltas.get(id)!.id}`}>
                  {deltas.get(id)!.items.map((d) => (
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
  rates,
}: {
  /** Your bank rate per resource (harbours); cards show 3:1 or 2:1 when better than 4:1. */
  rates?: Partial<Record<(typeof RESOURCES)[number], number>>;
  hand: ResourceCounts;
  cards: DevCard[];
  fresh: DevCard[];
  playable: Partial<Record<DevCard, boolean>>;
  onPlay: (c: DevCard) => void;
}) {
  const counts = new Map<DevCard, number>();
  for (const c of cards) counts.set(c, (counts.get(c) ?? 0) + 1);
  // Owner: cards free-floating, like a hand held over the table. Only what you hold is shown, fanned out;
  // several of a kind sit as one stack with a count.
  type Item =
    | { kind: 'res'; r: (typeof RESOURCES)[number]; n: number }
    | { kind: 'dev'; c: DevCard; n: number }
    | { kind: 'new'; c: DevCard; i: number };
  const items: Item[] = [
    ...RESOURCES.filter((r) => hand[r] > 0).map((r) => ({ kind: 'res' as const, r, n: hand[r] })),
    ...[...counts].map(([c, n]) => ({ kind: 'dev' as const, c, n })),
    ...fresh.map((c, i) => ({ kind: 'new' as const, c, i })),
  ];
  const mid = (items.length - 1) / 2;
  const fan = (i: number) => ({
    ['--rot' as string]: `${(i - mid) * 3.2}deg`,
    ['--drop' as string]: `${Math.abs(i - mid) ** 1.6 * 2.2}px`,
  });
  const explaining = useContext(ExplainingContext);
  const stack = (n: number) => (n >= 3 ? 'stack3' : n === 2 ? 'stack2' : '');
  return (
    <div className="handbar" style={{ ['--n' as string]: Math.max(1, items.length) }}>
      {items.length === 0 && <div className="hand-empty">No cards in hand</div>}
      {items.map((it, i) => {
        if (it.kind === 'res')
          return (
            <div
              key={it.r}
              className={`pcard res ${stack(it.n)}`}
              data-help={`res:${it.r}`}
              style={{ ...fan(i), ['--rc' as string]: RESOURCE_COLOR[it.r] }}
              title={
                (rates?.[it.r] ?? 4) < 4
                  ? `${RESOURCE_NAME[it.r]} × ${it.n}: your harbour trades ${rates![it.r]} of these for any 1 card`
                  : `${RESOURCE_NAME[it.r]} × ${it.n}`
              }
            >
              <span className="pcard-name">{RESOURCE_NAME[it.r]}</span>
              <ResourceIcon resource={it.r} size={46} />
              {(rates?.[it.r] ?? 4) < 4 && <span className="pcard-rate">{rates![it.r]}:1</span>}
              {it.n > 1 && <span className="rcount">{it.n}</span>}
            </div>
          );
        if (it.kind === 'dev')
          return (
            <button
              key={it.c}
              className={`pcard dev ${stack(it.n)} ${playable[it.c] ? 'playable' : ''}`}
              data-help={`dev:${it.c}`}
              style={fan(i)}
              disabled={!playable[it.c] && !explaining}
              onClick={() => onPlay(it.c)}
              title={`${DEV_NAME[it.c]}: ${DEV_HELP[it.c]}`}
            >
              <span className="pcard-name">{DEV_NAME[it.c]}</span>
              <DevCardIcon card={it.c} size={40} />
              {it.n > 1 && <span className="rcount">{it.n}</span>}
            </button>
          );
        return (
          <div
            key={`f${it.i}`}
            className="pcard dev fresh"
            data-help={`dev-new:${it.c}`}
            style={fan(i)}
            title={`${DEV_NAME[it.c]}: bought this turn, playable from your next turn`}
          >
            <span className="pcard-name">{DEV_NAME[it.c]}</span>
            <DevCardIcon card={it.c} size={40} />
            <span className="pcard-ribbon">New</span>
          </div>
        );
      })}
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

/**
 * Dice roll chart (owner 2026-12-01: "hard to decipher"). One column per total: the count is written on top,
 * the solid bar is what was rolled, the shaded box behind it is what average luck would give. The last roll is
 * outlined and 7 is red. A sentence underneath says in plain words which numbers are running hot or cold.
 */
export function DiceStats({
  rolls: all,
  rollsBy,
  recent = [],
  names,
  last = null,
}: {
  rolls: number[];
  rollsBy: number[][];
  /** The last rolls in order, [player, total] (D225). */
  recent?: [number, number][];
  names: (p: number) => string;
  /** The most recent roll's total, outlined in the chart. */
  last?: number | null;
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
          Everyone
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
        {total === 0 ? (
          'No rolls yet.'
        ) : (
          <>
            <b>{total}</b> {total === 1 ? 'roll' : 'rolls'}
            {who !== null && ` by ${names(who)}`}, <b>{sevens}</b> {sevens === 1 ? 'seven' : 'sevens'}
            {last !== null && who === null && (
              <>
                , last roll <b>{last}</b>
              </>
            )}
          </>
        )}
      </div>
      {recent.length > 0 && who === null && <RollHistory recent={recent} names={names} />}
      <div className="bars" role="img" aria-label={luckSentence(rolls, total)}>
        {Array.from({ length: 11 }, (_, i) => {
          const n = i + 2;
          const got = rolls[n] ?? 0;
          const expected = (total * diceWays(n)) / 36;
          return (
            <div
              key={n}
              className={`bar ${n === 7 ? 'seven' : ''} ${who === null && n === last ? 'last' : ''}`}
              title={`${n}: rolled ${got} ${got === 1 ? 'time' : 'times'}; with average luck about ${expected.toFixed(1)}`}
            >
              <div className="expected" style={{ height: `${(expected / max) * 100}%` }} />
              <div className="fill" style={{ height: `${(got / max) * 100}%` }} />
              <div className="count" style={{ bottom: `${(got / max) * 100}%` }}>
                {got > 0 ? got : ''}
              </div>
              <div className="n">{n}</div>
            </div>
          );
        })}
      </div>
      <div className="legend">
        <span className="key-fill" /> rolled <span className="key-exp" /> average luck
      </div>
      {total >= 6 && <p className="ds-luck">{luckSentence(rolls, total)}</p>}
    </div>
  );
}

/**
 * The roll history (D225): the last rolls in order, newest on the right, each in the colour of whoever rolled it;
 * 7s are red. The counts above show how often; this shows the streaks ("three 8s in a row").
 */
export function RollHistory({ recent, names }: { recent: [number, number][]; names: (p: number) => string }) {
  const shown = recent.slice(-12);
  return (
    <div className="roll-history" aria-label={`Last rolls: ${shown.map(([, t]) => t).join(', ')}`}>
      <small>Last rolls</small>
      <span className="rh-row">
        {shown.map(([p, t], i) => (
          <span
            key={recent.length - shown.length + i}
            className={`rh-roll ${t === 7 ? 'seven' : ''} ${i === shown.length - 1 ? 'newest' : ''}`}
            style={{ ['--pc' as string]: playerColor(p) }}
            title={`${names(p)} rolled ${t}`}
          >
            {t}
          </span>
        ))}
      </span>
    </div>
  );
}

/** Plain words for the chart: the number most above and most below average luck. */
export function luckSentence(rolls: number[], total: number): string {
  if (total === 0) return 'No rolls yet.';
  let hot = 0;
  let hotBy = 0;
  let cold = 0;
  let coldBy = 0;
  for (let n = 2; n <= 12; n++) {
    const d = (rolls[n] ?? 0) - (total * diceWays(n)) / 36;
    if (d > hotBy) [hot, hotBy] = [n, d];
    if (d < coldBy) [cold, coldBy] = [n, d];
  }
  const parts: string[] = [];
  if (hotBy >= 1.5) parts.push(`${hot} is coming up more than usual`);
  if (coldBy <= -1.5) parts.push(`${cold} less than usual`);
  return parts.length ? `${parts.join(', ')}.` : 'The dice are close to average so far.';
}

// ---------------------------------------------------------------- costs card

const COST_ROWS: {
  name: string;
  icon: ReactElement;
  cost: Partial<ResourceCounts>;
  vp: string;
  piece?: 'roads' | 'settlements' | 'cities';
}[] = [
  { name: 'Road', piece: 'roads', icon: <RoadIcon size={22} />, cost: { lumber: 1, brick: 1 }, vp: '' },
  {
    name: 'Settlement',
    piece: 'settlements',
    icon: <SettlementIcon size={22} />,
    cost: { lumber: 1, brick: 1, wool: 1, grain: 1 },
    vp: '1',
  },
  { name: 'City', piece: 'cities', icon: <CityIcon size={22} />, cost: { grain: 2, ore: 3 }, vp: '2' },
  { name: 'Development', icon: <ScrollIcon size={22} />, cost: { wool: 1, grain: 1, ore: 1 }, vp: '?' },
];

/** Shown and hidden from the toolbar's Building costs button (prefs `costs`); tap the card itself to hide it. */
export function CostsCard({
  supply,
}: {
  /** your pieces left, shown beside each piece (D259) */
  supply?: { roads: number; settlements: number; cities: number } | undefined;
}) {
  const on = useSyncExternalStore(costs.subscribe, () => costs.on);
  if (!on) return null;
  return (
    <div className="costs-card" data-help="costs" onClick={() => costs.set(false)} title="Tap to hide">
      <div className="costs-title">Building costs</div>
      {COST_ROWS.map((row) => (
        <div key={row.name} className="cost-row">
          <span className="cost-piece">{row.icon}</span>
          <span className="cost-name">
            {row.name}
            {supply && row.piece && (
              <small className={`cost-left ${supply[row.piece] === 0 ? 'none' : ''}`}>
                {supply[row.piece]} left
              </small>
            )}
          </span>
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
