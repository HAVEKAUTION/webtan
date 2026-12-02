/**
 * Trading with players (owner 2026-12-02: the old window "feels a little jank visually"). Two pieces:
 *  - TradeDesk: making an offer (or a counter-offer). It sits low over the table above your hand instead of a
 *    window over the board: big cards you tap to add, a badge with a minus to take one back, a "?" card for
 *    "N of anything" (D142), and the players as coloured chips you switch on or off.
 *  - OfferPanel: an offer on the right edge, read from your side: "+2 [card]" you get, "−1 [card]" you give, and
 *    three square buttons: decline, counter, accept. The maker sees each player's answer beside their name.
 * They only collect choices; the engine decides what is legal.
 */
import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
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
import { CheckIcon, CrossIcon, ResourceIcon, TradeIcon } from './icons';
import { RESOURCE_COLOR, RESOURCE_NAME, playerColor } from './theme';

const MAX_ANY = 4;

/** One big tappable card with a count badge (TradeDesk). */
function DeskCard({
  r,
  n,
  have,
  disabled,
  onAdd,
  onRemove,
}: {
  r: Resource | 'any';
  n: number;
  /** cards of this kind in your hand (the give row) */
  have?: number;
  disabled: boolean;
  onAdd: () => void;
  onRemove: () => void;
}) {
  const name = r === 'any' ? 'Anything' : RESOURCE_NAME[r];
  return (
    <div className={`tcard-slot ${n > 0 ? 'picked' : ''}`}>
      <button
        className="pcard res tcard"
        style={{ ['--rc' as string]: r === 'any' ? '#8a6a44' : RESOURCE_COLOR[r] }}
        disabled={disabled}
        onClick={onAdd}
        title={r === 'any' ? 'Ask for cards of their choice' : `Add ${name}`}
        aria-label={`Add ${name}`}
      >
        <span className="pcard-name">{name}</span>
        {r === 'any' ? <span className="tcard-any">?</span> : <ResourceIcon resource={r} size={44} />}
        {have !== undefined && <span className="tcard-have">{have}</span>}
      </button>
      {n > 0 && (
        <button
          className="tcard-count"
          onClick={onRemove}
          title={`One less ${name}`}
          aria-label={`Remove ${name}`}
        >
          {n}
          <i>−</i>
        </button>
      )}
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
  const [any, setAny] = useState(0);
  const mustGive = counterTo?.getAny ?? 0;
  // Peek at the board (owner 2026-12-04): the desk slides down out of the way so you can look at the island, and a
  // tab brings it back exactly as you left it. Esc while peeking brings it back instead of closing.
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (peek) setPeek(false);
      else onClose();
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, peek]);
  const ok =
    totalCards(give) > 0 &&
    (any > 0 || totalCards(get) > 0) &&
    (!mustGive || totalCards(give) === mustGive) &&
    to.length > 0 &&
    RESOURCES.every((r) => !(give[r] && get[r]));
  const add = (c: ResourceCounts, set: (c: ResourceCounts) => void, r: Resource, d: number) =>
    set({ ...c, [r]: Math.max(0, c[r] + d) });
  return (
    <div className={`desk-shade ${peek ? 'peeking' : ''}`} onClick={() => !peek && onClose()}>
      {peek && (
        <button className="desk-return" onClick={() => setPeek(false)}>
          <TradeIcon size={20} /> Back to the trade
        </button>
      )}
      <section
        className="trade-desk"
        role="dialog"
        aria-hidden={peek || undefined}
        aria-label={counterTo ? 'Counter-offer' : 'Offer a trade'}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="desk-head">
          <TradeIcon size={26} />
          <h3>{counterTo ? `Counter-offer to ${names(counterTo.from)}` : 'Offer a trade'}</h3>
          <button
            className="desk-peek"
            title="Slide the trade down to look at the board; your offer stays as it is"
            onClick={() => setPeek(true)}
          >
            Look at the board
          </button>
        </header>
        <div className="desk-row">
          <div className="desk-label minus">
            You give
            {mustGive > 0 && <small>pick {mustGive}</small>}
          </div>
          <div className="desk-cards">
            {RESOURCES.map((r) => (
              <DeskCard
                key={r}
                r={r}
                n={give[r]}
                have={hand[r]}
                disabled={give[r] >= hand[r] || get[r] > 0}
                onAdd={() => add(give, setGive, r, 1)}
                onRemove={() => add(give, setGive, r, -1)}
              />
            ))}
          </div>
        </div>
        <div className="desk-row">
          <div className="desk-label plus">You get</div>
          <div className="desk-cards">
            {RESOURCES.map((r) => (
              <DeskCard
                key={r}
                r={r}
                n={any ? 0 : get[r]}
                disabled={any > 0 || give[r] > 0}
                onAdd={() => add(get, setGet, r, 1)}
                onRemove={() => add(get, setGet, r, -1)}
              />
            ))}
            {!counterTo && (
              <DeskCard
                r="any"
                n={any}
                disabled={any >= MAX_ANY}
                onAdd={() => {
                  setAny(any + 1);
                  setGet(emptyCounts());
                }}
                onRemove={() => setAny(any - 1)}
              />
            )}
          </div>
        </div>
        <footer className="desk-foot">
          {!counterTo && (
            <div className="desk-to" aria-label="Offer to">
              {others.map((p) => {
                const on = to.includes(p);
                return (
                  <button
                    key={p}
                    className={`who-chip ${on ? 'on' : ''}`}
                    style={{ ['--pc' as string]: playerColor(p) }}
                    aria-pressed={on}
                    title={on ? `Leave ${names(p)} out` : `Offer to ${names(p)} too`}
                    onClick={() => setTo(on ? to.filter((x) => x !== p) : [...to, p])}
                  >
                    <i />
                    {names(p)}
                  </button>
                );
              })}
            </div>
          )}
          <div className="desk-go">
            <button className="sq-btn no" title="Cancel (Esc)" aria-label="Cancel" onClick={onClose}>
              <CrossIcon size={26} />
            </button>
            <button
              className="sq-btn yes"
              disabled={!ok}
              title={counterTo ? 'Send counter-offer' : 'Send offer'}
              aria-label={counterTo ? 'Send counter-offer' : 'Send offer'}
              onClick={() => onPropose(give, any > 0 ? emptyCounts() : get, to, any > 0 ? any : undefined)}
            >
              <CheckIcon size={26} />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

/** "+2 [card]" rows for one side of an offer. */
function Side({ counts, sign, any }: { counts: ResourceCounts; sign: '+' | '−'; any?: number }) {
  const items = RESOURCES.filter((r) => counts[r] > 0);
  return (
    <div className={`offer-side ${sign === '+' ? 'plus' : 'minus'}`}>
      {any ? (
        <div className="offer-item">
          <b>
            {sign}
            {any}
          </b>
          <span className="mini-card any" title="Cards of their choice">
            ?
          </span>
        </div>
      ) : (
        items.map((r) => (
          <div key={r} className="offer-item" title={RESOURCE_NAME[r]}>
            <b>
              {sign}
              {counts[r]}
            </b>
            <span className="mini-card" style={{ ['--rc' as string]: RESOURCE_COLOR[r] }}>
              <ResourceIcon resource={r} size={30} />
            </span>
          </div>
        ))
      )}
    </div>
  );
}

const REPLY: Record<string, string> = {
  accepted: 'accepts',
  declined: 'declines',
  countered: 'counters',
  pending: 'thinking…',
};

/** Trade offer card on the right side of the screen. */
export function OfferPanel({
  view,
  legal,
  seat,
  names,
  act,
  hidden = false,
  onBlock,
  onBlockAll,
}: {
  view: PlayerView;
  legal: LegalSummary;
  seat: number;
  names: (p: number) => string;
  act: (a: Action) => void;
  hidden?: boolean;
  onBlock?: (from: number) => void;
  onBlockAll?: () => void;
}) {
  const o = view.tradeOffer!;
  const mine = o.from === seat;
  // The counter desk belongs to one offer: if that offer is withdrawn or replaced, it closes by itself.
  const offerKey = `${o.from}:${JSON.stringify(o.give)}:${JSON.stringify(o.get)}:${o.getAny ?? 0}`;
  const [counterFor, setCounterFor] = useState<string | null>(null);
  const countering = counterFor === offerKey;
  const setCountering = (on: boolean) => setCounterFor(on ? offerKey : null);
  if (hidden || (!mine && !o.to.includes(seat))) return null;
  // From the reader's side: what *you* would receive / pay.
  const youGet = mine ? o.get : o.give;
  const youPay = mine ? o.give : o.get;
  // A hint only (the engine still decides): you can't accept an offer you can't pay for.
  const hand = view.players[seat]?.resources;
  const canPay = !hand || RESOURCES.every((r) => (hand[r] ?? 0) >= (youPay[r] ?? 0));
  const canCounter = !mine && o.to.includes(seat) && legal.phase === 'main';
  return (
    <div className="offer" style={{ ['--pc' as string]: playerColor(o.from) }}>
      <div className="offer-title">
        {mine ? (
          'Your offer'
        ) : (
          <>
            Offer from <b>{names(o.from)}</b>
          </>
        )}
      </div>
      <Side counts={youGet} sign="+" any={mine ? o.getAny : undefined} />
      <Side counts={youPay} sign="−" any={mine ? undefined : o.getAny} />
      {legal.canRespondToTrade && (
        <div className="offer-buttons">
          <button
            className="sq-btn no"
            title="Decline"
            aria-label="Decline"
            onClick={() => act({ type: 'respondTrade', player: seat, accept: false })}
          >
            <CrossIcon size={26} />
          </button>
          {canCounter && (
            <button
              className="sq-btn counter"
              title={
                o.getAny
                  ? 'Choose the cards you give'
                  : o.responses[seat] === 'countered'
                    ? 'Change your counter-offer'
                    : 'Counter-offer'
              }
              aria-label={o.getAny ? 'Choose cards to give' : 'Counter-offer'}
              onClick={() => setCountering(true)}
            >
              <TradeIcon size={26} />
            </button>
          )}
          {!o.getAny && (
            <button
              className="sq-btn yes"
              title={canPay ? 'Accept' : "You don't have the cards for this"}
              aria-label="Accept"
              disabled={!canPay}
              onClick={() => act({ type: 'respondTrade', player: seat, accept: true })}
            >
              <CheckIcon size={26} />
            </button>
          )}
        </div>
      )}
      {!legal.canRespondToTrade && canCounter && (
        <button className="mini counter-btn" onClick={() => setCountering(true)}>
          {o.responses[seat] === 'countered'
            ? 'Change counter-offer'
            : o.getAny
              ? 'Choose cards to give'
              : 'Counter-offer'}
        </button>
      )}
      {/* Drawn on the page itself, not inside this card: the card is moved with transform and scrolls, which
          trapped the full-screen desk inside a 250 px box (owner 2026-12-03: "counter offer appears broken"). */}
      {countering &&
        hand &&
        createPortal(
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
          />,
          document.body,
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
      {!mine && onBlockAll && (
        <button
          className="link-btn"
          title="Decline every offer for the rest of this game (undo in the game menu)"
          onClick={onBlockAll}
        >
          Block all offers
        </button>
      )}
      {mine && (
        <div className="offer-replies">
          {o.to.map((p) => {
            const state = o.responses[p] ?? 'pending';
            return (
              <div key={p} className={`reply ${state}`} style={{ ['--rp' as string]: playerColor(p) }}>
                <span className="reply-who">
                  <i />
                  {names(p)}
                </span>
                <span className={`reply-state ${state}`}>{REPLY[state] ?? state}</span>
                {state === 'countered' && o.counters?.[p] && (
                  <div className="reply-counter">
                    <Side counts={o.counters[p].give} sign="+" />
                    <Side counts={o.counters[p].get} sign="−" />
                  </div>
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
            );
          })}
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
