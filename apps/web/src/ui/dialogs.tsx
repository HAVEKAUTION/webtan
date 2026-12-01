/** Dialogs and side panels used during a game. They only collect choices; the engine decides legality. */
import { useState } from 'react';
import {
  RESOURCES,
  emptyCounts,
  totalCards,
  type Action,
  type LegalSummary,
  type PlayerView,
  type Resource,
  type ResourceCounts,
} from '@webtan/engine';
import {
  BankIcon,
  CardBackIcon,
  CheckIcon,
  CrossIcon,
  KnightIcon,
  ResourceIcon,
  RoadIcon,
  ScrollIcon,
  StarIcon,
  TradeIcon,
} from './icons';
import { RichText } from './RichText';
import { cardsText } from './eventText';
import { RESOURCE_NAME, playerColor } from './theme';

function Counter({
  counts,
  setCounts,
  max,
}: {
  counts: ResourceCounts;
  setCounts: (c: ResourceCounts) => void;
  max?: Partial<ResourceCounts>;
}) {
  return (
    <div className="counter">
      {RESOURCES.map((r) => {
        const full = max !== undefined && counts[r] >= (max[r] ?? 0);
        return (
          <div key={r} className="ctr">
            <button
              className="ctr-card"
              disabled={full}
              onClick={() => setCounts({ ...counts, [r]: counts[r] + 1 })}
              title={`Add ${RESOURCE_NAME[r]}`}
            >
              <ResourceIcon resource={r} size={34} />
              {max && <small>{max[r] ?? 0}</small>}
            </button>
            <div className="ctr-row">
              <button
                className="mini"
                disabled={counts[r] === 0}
                onClick={() => setCounts({ ...counts, [r]: counts[r] - 1 })}
              >
                −
              </button>
              <b>{counts[r]}</b>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DiscardDialog({
  hand,
  count,
  name,
  onDone,
}: {
  hand: ResourceCounts;
  count: number;
  name: string;
  onDone: (c: ResourceCounts) => void;
}) {
  const [sel, setSel] = useState(emptyCounts());
  const n = totalCards(sel);
  return (
    <div className="overlay">
      <div className="dialog">
        <h3>
          {name}: discard {count} cards
        </h3>
        <p className="hint">The robber came out. Pick which cards to give back to the bank.</p>
        <Counter counts={sel} setCounts={setSel} max={hand} />
        <button className="primary" disabled={n !== count} onClick={() => onDone(sel)}>
          Discard {n} of {count}
        </button>
      </div>
    </div>
  );
}

export function BankDialog({
  legal,
  hand,
  bank,
  onTrade,
  onClose,
}: {
  legal: LegalSummary;
  hand: ResourceCounts;
  bank: ResourceCounts;
  onTrade: (give: Resource, get: Resource) => void;
  onClose: () => void;
}) {
  const [give, setGive] = useState<Resource | null>(null);
  const [get, setGet] = useState<Resource | null>(null);
  // Nothing is traded until the Trade button confirms the pair (owner 2026-12-01).
  const ready =
    give !== null && get !== null && give !== get && hand[give] >= legal.tradeRates[give] && bank[get] > 0;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3 className="with-icon">
          <BankIcon size={28} /> Trade with the bank
        </h3>
        <p className="hint">Your rates include any harbours you have built on.</p>
        <div className="label">You give</div>
        <div className="pick-row">
          {RESOURCES.map((r) => (
            <button
              key={r}
              className={`res-pick ${give === r ? 'on' : ''}`}
              disabled={hand[r] < legal.tradeRates[r]}
              onClick={() => {
                setGive(r);
                if (get === r) setGet(null);
              }}
              title={`${legal.tradeRates[r]} ${RESOURCE_NAME[r]}`}
            >
              <ResourceIcon resource={r} size={30} />
              <span>{legal.tradeRates[r]}</span>
            </button>
          ))}
        </div>
        <div className="label">You get 1</div>
        <div className="pick-row">
          {RESOURCES.map((r) => (
            <button
              key={r}
              className={`res-pick ${get === r ? 'on' : ''}`}
              disabled={!give || give === r || bank[r] === 0}
              onClick={() => setGet(r)}
              title={RESOURCE_NAME[r]}
            >
              <ResourceIcon resource={r} size={30} />
            </button>
          ))}
        </div>
        <div className="bank-confirm">
          {ready ? (
            <span className="bank-summary">
              Give {legal.tradeRates[give]} <ResourceIcon resource={give} size={22} /> {RESOURCE_NAME[give]},
              get 1 <ResourceIcon resource={get} size={22} /> {RESOURCE_NAME[get]}
            </span>
          ) : (
            <span className="hint">Choose what to give, then what to get.</span>
          )}
        </div>
        <div className="pick-row">
          <button
            className="primary"
            disabled={!ready}
            onClick={() => {
              if (!ready) return;
              onTrade(give, get);
              setGive(null);
              setGet(null);
            }}
          >
            Trade
          </button>
          <button onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}

export function TradeDialog({
  view,
  seat,
  hand,
  names,
  onPropose,
  onClose,
  counterTo,
}: {
  view: PlayerView;
  seat: number;
  hand: ResourceCounts;
  names: (p: number) => string;
  onPropose: (give: ResourceCounts, get: ResourceCounts, to: number[], getAny?: number) => void;
  onClose: () => void;
  /**
   * Counter-offer mode: starts from the offer turned around, and goes back only to its maker. For an "N for
   * anything" offer (D142) you pick exactly N cards to give.
   */
  counterTo?: { from: number; give: ResourceCounts; get: ResourceCounts; getAny?: number };
}) {
  const others = counterTo ? [counterTo.from] : view.turnOrder.filter((p) => p !== seat);
  const [give, setGive] = useState(counterTo ? { ...counterTo.get } : emptyCounts());
  const [get, setGet] = useState(counterTo ? { ...counterTo.give } : emptyCounts());
  const [to, setTo] = useState<number[]>(others);
  // "N for anything" (D142): ask for N cards and let them choose which
  const [any, setAny] = useState(0);
  const mustGive = counterTo?.getAny ?? 0;
  const ok =
    totalCards(give) > 0 &&
    (any > 0 || totalCards(get) > 0) &&
    (!mustGive || totalCards(give) === mustGive) &&
    to.length > 0 &&
    RESOURCES.every((r) => !(give[r] && get[r]));
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3 className="with-icon">
          <TradeIcon size={28} /> {counterTo ? `Counter-offer to ${names(counterTo.from)}` : 'Offer a trade'}
        </h3>
        <div className="label">
          You give
          {mustGive > 0 && ` (they asked for ${mustGive} card${mustGive > 1 ? 's' : ''} of your choice)`}
        </div>
        <Counter counts={give} setCounts={setGive} max={hand} />
        <div className="label">You want</div>
        {any > 0 ? (
          <div className="any-ask">
            <b>
              {any} card{any > 1 ? 's' : ''} of anything
            </b>
            <span className="hint">they choose which</span>
            <button className="mini" disabled={any <= 1} onClick={() => setAny(any - 1)} aria-label="Fewer">
              −
            </button>
            <button className="mini" disabled={any >= 4} onClick={() => setAny(any + 1)} aria-label="More">
              +
            </button>
            <button className="mini" onClick={() => setAny(0)}>
              Name the cards instead
            </button>
          </div>
        ) : (
          <>
            <Counter counts={get} setCounts={setGet} />
            {!counterTo && (
              <button
                className="link-btn"
                onClick={() => {
                  setAny(1);
                  setGet(emptyCounts());
                }}
              >
                Ask for anything instead
              </button>
            )}
          </>
        )}
        {!counterTo && <div className="label">Offer to</div>}
        <div className="pick-row" hidden={!!counterTo}>
          {others.map((p) => (
            <label key={p} className="who" style={{ borderColor: playerColor(p) }}>
              <input
                type="checkbox"
                checked={to.includes(p)}
                onChange={(e) => setTo(e.target.checked ? [...to, p] : to.filter((x) => x !== p))}
              />
              {names(p)}
            </label>
          ))}
        </div>
        <div className="pick-row">
          <button
            className="primary"
            disabled={!ok}
            onClick={() => onPropose(give, any > 0 ? emptyCounts() : get, to, any > 0 ? any : undefined)}
          >
            {counterTo ? 'Send counter-offer' : 'Send offer'}
          </button>
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

/** Trade offer card on the right side of the screen (reference layout). */
export function OfferPanel({
  view,
  legal,
  seat,
  names,
  act,
  hidden = false,
  onBlock,
}: {
  view: PlayerView;
  legal: LegalSummary;
  seat: number;
  names: (p: number) => string;
  act: (a: Action) => void;
  hidden?: boolean;
  onBlock?: (from: number) => void;
}) {
  const o = view.tradeOffer!;
  const mine = o.from === seat;
  const [countering, setCountering] = useState(false);
  if (hidden || (!mine && !o.to.includes(seat))) return null;
  // From the reader's side: what *you* would receive / pay.
  const youGet = mine ? o.get : o.give;
  const youPay = mine ? o.give : o.get;
  const anyText = o.getAny
    ? `${o.getAny} card${o.getAny > 1 ? 's' : ''} of ${mine ? 'anything' : 'your choice'}`
    : '';
  // A hint only (the engine still decides): you can't accept an offer you can't pay for.
  const hand = view.players[seat]?.resources;
  const canPay = !hand || RESOURCES.every((r) => (hand[r] ?? 0) >= (youPay[r] ?? 0));
  return (
    <div className="offer" style={{ ['--pc' as string]: playerColor(o.from) }}>
      <div className="offer-title">{mine ? 'Your offer' : `Offer from ${names(o.from)}`}</div>
      <div className="offer-line plus">
        <span>+</span>
        {mine && anyText ? <i>{anyText}</i> : <RichText text={cardsText(youGet)} size={28} />}
      </div>
      <div className="offer-line minus">
        <span>−</span>
        {!mine && anyText ? <i>{anyText}</i> : <RichText text={cardsText(youPay)} size={28} />}
      </div>
      {legal.canRespondToTrade && o.getAny ? (
        <div className="offer-buttons">
          <button
            className="icon-btn"
            title="Decline"
            onClick={() => act({ type: 'respondTrade', player: seat, accept: false })}
          >
            <CrossIcon size={30} />
          </button>
          <button className="primary mini" onClick={() => setCountering(true)}>
            Choose cards to give
          </button>
        </div>
      ) : (
        legal.canRespondToTrade && (
          <div className="offer-buttons">
            <button
              className="icon-btn"
              title="Decline"
              onClick={() => act({ type: 'respondTrade', player: seat, accept: false })}
            >
              <CrossIcon size={30} />
            </button>
            <button
              className="icon-btn"
              title={canPay ? 'Accept' : "You don't have the cards for this"}
              disabled={!canPay}
              onClick={() => act({ type: 'respondTrade', player: seat, accept: true })}
            >
              <CheckIcon size={30} />
            </button>
          </div>
        )
      )}
      {!mine && o.to.includes(seat) && legal.phase === 'main' && !o.getAny && (
        <button className="mini counter-btn" onClick={() => setCountering(true)}>
          {o.responses[seat] === 'countered' ? 'Change counter-offer' : 'Counter-offer'}
        </button>
      )}
      {countering && hand && (
        <TradeDialog
          view={view}
          seat={seat}
          hand={hand}
          names={names}
          counterTo={{ from: o.from, give: o.give, get: o.get, getAny: o.getAny }}
          onClose={() => setCountering(false)}
          onPropose={(give, get) => {
            act({ type: 'counterTrade', player: seat, give, get });
            setCountering(false);
          }}
        />
      )}
      {!mine && onBlock && (
        <button
          className="link-btn"
          title={`Decline this and every later offer from ${names(o.from)} this game`}
          onClick={() => onBlock(o.from)}
        >
          Block offers from {names(o.from)}
        </button>
      )}
      {mine && (
        <div className="offer-replies">
          {o.to.map((p) => (
            <div key={p} className="reply" style={{ borderColor: playerColor(p) }}>
              <span>{names(p)}</span>
              <span className={`reply-state ${o.responses[p] ?? 'pending'}`}>
                {o.responses[p] === 'accepted'
                  ? 'accepts'
                  : o.responses[p] === 'declined'
                    ? 'declines'
                    : o.responses[p] === 'countered'
                      ? 'counters'
                      : 'thinking…'}
              </span>
              {o.responses[p] === 'countered' && o.counters?.[p] && (
                <span className="counter-terms">
                  <RichText
                    text={`+${cardsText(o.counters[p].give)} −${cardsText(o.counters[p].get)}`}
                    size={18}
                  />
                </span>
              )}
              {legal.canAcceptCounterFrom.includes(p) && (
                <button
                  className="primary mini"
                  onClick={() => act({ type: 'acceptCounter', player: seat, with: p })}
                >
                  Take it
                </button>
              )}
              {legal.canConfirmTradeWith.includes(p) && (
                <button
                  className="primary mini"
                  onClick={() => act({ type: 'confirmTrade', player: seat, with: p })}
                >
                  Trade
                </button>
              )}
            </div>
          ))}
          {legal.canCancelTrade && (
            <button className="mini" onClick={() => act({ type: 'cancelTrade', player: seat })}>
              Withdraw offer
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function PickDialog({
  title,
  picks,
  bank,
  onDone,
  onClose,
}: {
  title: string;
  picks: number;
  bank?: ResourceCounts;
  onDone: (rs: Resource[]) => void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState<Resource[]>([]);
  const left = (r: Resource) => (bank ? bank[r] - sel.filter((x) => x === r).length : Infinity);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="pick-row">
          {RESOURCES.map((r) => (
            <button
              key={r}
              className="res-pick"
              disabled={sel.length >= picks || left(r) <= 0}
              onClick={() => setSel([...sel, r])}
              title={RESOURCE_NAME[r]}
            >
              <ResourceIcon resource={r} size={34} />
            </button>
          ))}
        </div>
        <div className="chosen">
          Chosen:{' '}
          {sel.length ? (
            sel.map((r, i) => <ResourceIcon key={i} resource={r} size={26} />)
          ) : (
            <i>nothing yet</i>
          )}
        </div>
        <div className="pick-row">
          <button className="primary" disabled={sel.length !== picks} onClick={() => onDone(sel)}>
            Play card
          </button>
          <button onClick={() => setSel([])}>Clear</button>
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Robbing (owner 2026-11-30): pick a player, not a building. Shows only public facts (hand size, development
 * cards held, knights played, longest road, points) and offers "Leave it to chance" (engine action `stealRandom`).
 */
export function StealDialog({
  view,
  candidates,
  names,
  onSteal,
  onRandom,
}: {
  view: PlayerView;
  candidates: number[];
  names: (p: number) => string;
  onSteal: (p: number) => void;
  /** Absent after a Knight: the victim is always chosen (RULES §6.5). */
  onRandom?: () => void;
}) {
  return (
    <div className="overlay soft">
      <div className="dialog steal-dialog" data-help="steal">
        <h3>Who do you rob?</h3>
        <p className="steal-sub">You take one card at random from the player you pick.</p>
        <div className="steal-list">
          {candidates.map((p) => {
            const pl = view.players[p]!;
            return (
              <button
                key={p}
                className="steal-row"
                style={{ ['--pc' as string]: playerColor(p) }}
                onClick={() => onSteal(p)}
              >
                <span className="steal-name">{names(p)}</span>
                <span className="steal-stat" title="Cards in hand">
                  <CardBackIcon size={20} /> {pl.resourceCount}
                </span>
                <span className="steal-stat" title="Development cards held">
                  <ScrollIcon size={20} /> {pl.devCardCount}
                </span>
                <span className="steal-stat" title="Knights played">
                  <KnightIcon size={20} /> {pl.knightsPlayed}
                </span>
                <span className="steal-stat" title="Longest road">
                  <RoadIcon size={20} /> {pl.longestRoad}
                </span>
                <span className="steal-stat" title="Points">
                  <StarIcon size={20} /> {pl.publicPoints}
                </span>
              </button>
            );
          })}
        </div>
        {candidates.length > 1 && onRandom && (
          <button className="steal-random" onClick={onRandom}>
            Leave it to chance
            <small>A random player is robbed, and everyone is told it was random.</small>
          </button>
        )}
      </div>
    </div>
  );
}
