/** Dialogs and side panels used during a game. They only collect choices; the engine decides legality. */
import { useState } from 'react';
import {
  RESOURCES,
  emptyCounts,
  totalCards,
  type LegalSummary,
  type PlayerView,
  type Resource,
  type ResourceCounts,
} from '@webtan/engine';
import { BankIcon, CardBackIcon, KnightIcon, ResourceIcon, RoadIcon, ScrollIcon, StarIcon } from './icons';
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

export { OfferPanel, TradeDialog } from './trade';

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
