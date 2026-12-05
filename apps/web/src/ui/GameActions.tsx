/** The action bar under the board (roll, build, trade, end turn or Done), the status line and keyboard shortcuts. Split out of Game.tsx (D270). */
import { useContext, useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { MAX_SEAT_BID } from '@webtan/engine';
import { emptyCounts, totalCards, type Action, type LegalSummary, type PlayerView } from '@webtan/engine';
import { autoRoll } from './prefs';
import { type Resource } from '@webtan/engine';
import type { Snapshot } from '../session/types';
import { ClockRing } from './TurnTimer';
import { ExplainingContext } from './explain';
import {
  BankIcon,
  CityIcon,
  DieFace,
  EndTurnIcon,
  RoadIcon,
  ScrollIcon,
  SettlementIcon,
  TradeIcon,
} from './icons';
import { RESOURCE_NAME } from './theme';

/** 'devCard': the Card button was pressed once and waits for the confirming second press (owner 2026-12-01). */
export type BuildMode = 'road' | 'settlement' | 'city' | 'devCard' | null;

export type Dialog = 'bank' | 'trade' | 'yearOfPlenty' | 'monopoly' | null;

export function statusLine(
  view: PlayerView,
  legal: LegalSummary | null,
  names: (p: number) => string,
  seat: number | null,
  hotSeat: boolean,
): string {
  const ph = view.phase;
  const active = view.turn.active;
  const mine = seat === active;
  const who = mine ? (hotSeat ? names(active) : 'You') : names(active);
  switch (ph.kind) {
    case 'bidding':
      return legal?.canBid
        ? 'Bid for the first seat: how many extra points would you play to, to go first?'
        : 'Waiting for the other bid…';
    case 'setup':
      return mine
        ? `${who}: place a ${ph.step === 'settlement' ? 'settlement' : 'road next to it'} (round ${ph.round} of 2)`
        : `${who} is placing a ${ph.step}`;
    case 'preRoll':
      return mine ? `${who}: roll the dice` : `${who} is about to roll`;
    case 'discard':
      return legal && legal.discardCount > 0
        ? `Discard ${legal.discardCount} cards`
        : 'Waiting for players to discard…';
    case 'moveRobber':
      return mine
        ? `${who}: move the robber to a glowing tile, or let fate decide`
        : ph.source === 'knight'
          ? `${who} is playing a Knight`
          : `${who} is moving the robber`;
    case 'steal':
      return mine ? `${who}: choose who to rob` : `${who} is choosing who to rob`;
    case 'main':
      return mine ? `${who}: build, trade, or end your turn` : `${who}'s turn`;
    case 'specialBuild':
      // RULES §4.4 (D267): 5-6 players build in turn between turns
      return mine
        ? `${who}: build before the next turn (no trading or cards), then Done`
        : `${who} may build before the next turn`;
    case 'roadBuilding':
      return mine
        ? `Road Building: place ${ph.remaining} road${ph.remaining > 1 ? 's' : ''}`
        : `${who} is playing Road Building`;
    case 'gameOver':
      return view.winner !== null ? `${names(view.winner)} won the game` : 'Game over';
  }
}

export function ActionBar({
  legal,
  view,
  seat,
  build,
  setBuild,
  openDialog,
  act,
  clock,
}: {
  clock: Snapshot['clock'];
  legal: LegalSummary;
  view: PlayerView;
  seat: number;
  build: BuildMode;
  setBuild: (b: BuildMode) => void;
  openDialog: (d: Dialog) => void;
  act: (a: Action) => void;
}) {
  const main = legal.phase === 'main' && view.turn.active === seat && !view.tradeOffer;
  // RULES §4.4 (D267): your part of the special building phase: the build buttons and Done, no trading
  const special = legal.phase === 'specialBuild' && view.turn.active === seat;
  const toggle = (b: Exclude<BuildMode, null>) => setBuild(build === b ? null : b);
  const hand = view.players[seat]!.resources ?? emptyCounts();
  const supply = view.players[seat]!.supply; // pieces left (owner idea, D259)
  const hasCards = totalCards(hand) > 0;
  // quicker turns (D229): repeat your last bank trade in one tap, while you can still pay for it
  const last = lastBank.get(seat);
  const repeat =
    main && last && legal.canTrade && hand[last.give] >= legal.tradeRates[last.give]
      ? {
          label: `${legal.tradeRates[last.give]} ${RESOURCE_NAME[last.give]} for 1 ${RESOURCE_NAME[last.get]}`,
          run: () => act({ type: 'bankTrade', player: seat, give: last.give, get: last.get }),
        }
      : undefined;
  // and End turn glows when there is nothing left you could build, buy, trade or play
  const nothingLeft =
    (main || special) &&
    !legal.canBuyDevCard &&
    !legal.roadEdges.length &&
    !legal.settlementVertices.length &&
    !legal.cityVertices.length &&
    !legal.canTrade &&
    !Object.values(legal.playable).some(Boolean);
  if (legal.canBid) {
    // RULES §3.5 (D221): a secret bid; the higher one starts and plays to that many more points
    return (
      <div className="actions seat-bid">
        <ClockRing clock={clock}>
          <span className="seat-bid-row" role="group" aria-label="Bid for the first seat">
            {Array.from({ length: MAX_SEAT_BID + 1 }, (_, n) => (
              <button
                key={n}
                title={
                  n === 0
                    ? 'No bid: go first only if the other player bids 0 too and wins the coin'
                    : `Play to ${view.config.victoryPoints + n} if you go first`
                }
                onClick={() => act({ type: 'bidSeat', player: seat, points: n })}
              >
                +{n}
              </button>
            ))}
          </span>
        </ClockRing>
      </div>
    );
  }
  if (legal.canRoll) {
    return (
      <div className="actions">
        <ClockRing clock={clock}>
          <button className="roll" data-help="roll" onClick={() => act({ type: 'rollDice', player: seat })}>
            <DieFace value={5} size={34} />
            <DieFace value={2} size={34} />
            <span>Roll</span>
          </button>
        </ClockRing>
      </div>
    );
  }
  if (legal.robberHexes.length > 0 && view.phase.kind === 'moveRobber' && view.phase.source !== 'knight') {
    return (
      <div className="actions">
        <button
          className="end-turn"
          data-help="random-robber"
          title="Let fate decide: the robber goes to a random tile and robs a random player there"
          onClick={() => act({ type: 'randomRobber', player: seat })}
        >
          <DieFace value={6} size={30} />
          <span>Random robber</span>
        </button>
      </div>
    );
  }
  if (!main && !legal.canEndTurn) return null;
  return (
    <div className="actions">
      {(main || special) && (
        <>
          <div className="act-group">
            {/* First and away from Trade / End turn, and two presses to buy: players bought cards by accident. */}
            <ActionButton
              label={build === 'devCard' ? 'Buy?' : 'Card'}
              help="devcard"
              title={
                build === 'devCard'
                  ? 'Press again to buy a development card (1 Wool, 1 Grain, 1 Ore)'
                  : 'Buy a development card'
              }
              on={build === 'devCard'}
              disabled={!legal.canBuyDevCard}
              onClick={() =>
                build === 'devCard' ? act({ type: 'buyDevCard', player: seat }) : toggle('devCard')
              }
              icon={<ScrollIcon size={34} />}
            />
            <ActionButton
              label="Road"
              help="road"
              title={`Build a road (${supply.roads} left)`}
              left={supply.roads}
              on={build === 'road'}
              disabled={legal.roadEdges.length === 0}
              onClick={() => toggle('road')}
              icon={<RoadIcon size={34} />}
            />
            <ActionButton
              label="Settlement"
              help="settlement"
              title={`Build a settlement (${supply.settlements} left)`}
              left={supply.settlements}
              on={build === 'settlement'}
              disabled={legal.settlementVertices.length === 0}
              onClick={() => toggle('settlement')}
              icon={<SettlementIcon size={34} />}
            />
            <ActionButton
              label="City"
              help="city"
              title={`Upgrade to a city (${supply.cities} left)`}
              left={supply.cities}
              on={build === 'city'}
              disabled={legal.cityVertices.length === 0}
              onClick={() => toggle('city')}
              icon={<CityIcon size={34} />}
            />
          </div>
          {main && (
            <TradeButton
              repeat={repeat}
              canBank={legal.canTrade}
              canPlayers={hasCards}
              onBank={() => openDialog('bank')}
              onPlayers={() => openDialog('trade')}
            />
          )}
        </>
      )}
      {legal.canEndTurn && (
        <ClockRing clock={clock}>
          <button
            className={`end-turn ${nothingLeft ? 'nothing-left' : ''}`}
            data-help="end-turn"
            title={
              special
                ? 'Done building: the next player may build, then the next turn starts'
                : nothingLeft
                  ? 'Nothing left you can do this turn: end it'
                  : 'End your turn'
            }
            onClick={() => act({ type: 'endTurn', player: seat })}
          >
            <EndTurnIcon size={30} />
            <span>{special ? 'Done' : 'End turn'}</span>
          </button>
        </ClockRing>
      )}
    </div>
  );
}

/** Each seat's last bank trade on this device, for "Again" in the Trade menu (D229). */
export const lastBank = new Map<number, { give: Resource; get: Resource }>();

/** Roll for me (D229): rolls a moment after your turn starts, unless you hold a Knight you might play first. */
export function AutoRoller({
  legal,
  seat,
  act,
}: {
  legal: LegalSummary;
  seat: number;
  act: (a: Action) => void;
}) {
  const on = useSyncExternalStore(autoRoll.subscribe, () => autoRoll.on);
  const knight = legal.playable.knight;
  useEffect(() => {
    if (!on || knight) return;
    const t = setTimeout(() => act({ type: 'rollDice', player: seat }), 700);
    return () => clearTimeout(t);
    // act changes every render; the roll is keyed on the seat and the switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, knight, seat]);
  return null;
}

/** One Trade button; its little menu holds "With players" and "With the bank" (owner: less crowded). */
export function TradeButton({
  repeat,
  canBank,
  canPlayers,
  onBank,
  onPlayers,
}: {
  /** Your last bank trade again, in one tap (D229). */
  repeat?: { label: string; run: () => void };
  canBank: boolean;
  canPlayers: boolean;
  onBank: () => void;
  onPlayers: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.('.trade-wrap')) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  const pick = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <div className="trade-wrap">
      {open && (
        <div className="trade-menu" role="menu">
          <button role="menuitem" disabled={!canPlayers} onClick={pick(onPlayers)}>
            <TradeIcon size={30} />
            <span>
              <b>With players</b>
              <small>Offer cards to the table</small>
            </span>
          </button>
          {repeat && (
            <button role="menuitem" onClick={pick(repeat.run)} title="Make the same bank trade again">
              <BankIcon size={30} />
              <span>
                <b>Again</b>
                <small>{repeat.label}</small>
              </span>
            </button>
          )}
          <button role="menuitem" disabled={!canBank} onClick={pick(onBank)}>
            <BankIcon size={30} />
            <span>
              <b>With the bank</b>
              <small>4:1, or better at your harbours</small>
            </span>
          </button>
        </div>
      )}
      <ActionButton
        label="Trade"
        help="trade"
        title="Trade with players or the bank"
        on={open}
        disabled={!canBank && !canPlayers}
        onClick={() => setOpen(!open)}
        icon={<TradeIcon size={34} />}
      />
    </div>
  );
}

export function ActionButton({
  label,
  title,
  icon,
  onClick,
  disabled,
  on,
  help,
  left,
}: {
  help?: string;
  /** pieces of this kind still in your supply (D259) */
  left?: number;
  label: string;
  title: string;
  icon: ReactElement;
  onClick: () => void;
  disabled?: boolean;
  on?: boolean;
}) {
  const explaining = useContext(ExplainingContext);
  return (
    <button
      className={`action-btn ${on ? 'on' : ''} ${disabled ? 'is-disabled' : ''}`}
      data-help={help}
      title={title}
      aria-label={title}
      disabled={disabled && !explaining}
      onClick={onClick}
    >
      {icon}
      <span className="act-label">{label}</span>
      {left !== undefined && (
        <span className={`pieces-left ${left === 0 ? 'none' : left <= 1 ? 'low' : ''}`} aria-hidden>
          {left}
        </span>
      )}
    </button>
  );
}

/**
 * Keyboard shortcuts for the seat you control (accessibility pass): R or Space rolls, E ends the turn, 1/2/3 pick
 * road/settlement/city (the list is in HelpBook SHORTCUTS). Keys only suggest: every action still goes through the engine.
 */
export function Shortcuts({
  legal,
  seat,
  view,
  build,
  setBuild,
  act,
}: {
  legal: LegalSummary;
  seat: number;
  view: PlayerView;
  build: BuildMode;
  setBuild: (b: BuildMode) => void;
  act: (a: Action) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement)
        return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const k = e.key.toLowerCase();
      const main =
        (legal.phase === 'main' && !view.tradeOffer) || legal.phase === 'specialBuild'
          ? view.turn.active === seat
          : false;
      if ((k === 'r' || k === ' ') && legal.canRoll) {
        e.preventDefault();
        act({ type: 'rollDice', player: seat });
      } else if (k === 'e' && legal.canEndTurn) {
        act({ type: 'endTurn', player: seat });
      } else if (main && (k === '1' || k === '2' || k === '3')) {
        const b = (['road', 'settlement', 'city'] as const)[Number(k) - 1]!;
        setBuild(build === b ? null : b);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [legal, seat, view, build, setBuild, act]);
  return null;
}
