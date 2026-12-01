/**
 * The Cards panel (D140): the bank's cards left, and the card tracker, each shown when the table allows it.
 * Uses only what everyone at the table has seen (tracker.ts).
 */
import { useMemo } from 'react';
import { RESOURCES, type PlayerView } from '@webtan/engine';
import type { FeedItem } from '../session/types';
import { CardBackIcon, ResourceIcon } from './icons';
import { RESOURCE_NAME, playerColor } from './theme';
import { estimate, trackHands } from './tracker';

export function CardsPanel({
  view,
  feed,
  mySeat,
  names,
  table,
}: {
  view: PlayerView;
  feed: FeedItem[];
  mySeat: number | null;
  names: (p: number) => string;
  table: { cardTracker: boolean; showBank: boolean };
}) {
  const hands = useMemo(
    () =>
      table.cardTracker
        ? trackHands(
            feed.map((f) => f.event),
            view.players.length,
          )
        : [],
    [feed, table.cardTracker, view.players.length],
  );
  return (
    <div className="cards-panel">
      {table.showBank && (
        <>
          <div className="panel-title">The bank</div>
          <div className="cp-row cp-bank">
            {RESOURCES.map((r) => (
              <span key={r} className="cp-cell" title={`${RESOURCE_NAME[r]} left in the bank`}>
                <ResourceIcon resource={r} size={20} />
                <b>{view.bank[r]}</b>
              </span>
            ))}
            <span className="cp-cell" title="Development cards left">
              <CardBackIcon size={18} />
              <b>{view.devDeckCount}</b>
            </span>
          </div>
        </>
      )}
      {table.cardTracker && (
        <>
          <div className="panel-title">Card tracker</div>
          {view.turnOrder
            .filter((p) => p !== mySeat)
            .map((p) => {
              const total = view.players[p]!.resourceCount;
              const e = estimate(hands[p]!, total);
              return (
                <div key={p} className="cp-player" style={{ ['--pc' as string]: playerColor(p) }}>
                  <div className="cp-name">
                    <span>{names(p)}</span>
                    <small>
                      {total} card{total === 1 ? '' : 's'}
                      {e.unsure > 0 && ` · ${e.unsure} unsure`}
                    </small>
                  </div>
                  <div className="cp-row">
                    {RESOURCES.map((r) => {
                      const { min, max } = e.range[r];
                      return (
                        <span
                          key={r}
                          className={`cp-cell ${max === 0 ? 'none' : ''}`}
                          title={
                            min === max
                              ? `${RESOURCE_NAME[r]}: ${min}`
                              : `${RESOURCE_NAME[r]}: between ${min} and ${max}`
                          }
                        >
                          <ResourceIcon resource={r} size={18} />
                          <b>{min === max ? min : `${min}-${max}`}</b>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          <p className="cp-note">From what everyone saw. Steals between others show as a range.</p>
        </>
      )}
    </div>
  );
}
