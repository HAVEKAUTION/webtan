/** This fortnight's ranked map (D218), for the Ranked tab and the queue. */
import { useState } from 'react';
import { shelfMap } from '@webtan/engine';
import { featuredRanked, mapName } from '@webtan/protocol';

const DAY = 24 * 60 * 60 * 1000;

function untilText(ms: number): string {
  const days = Math.ceil(ms / DAY);
  return days <= 1 ? 'tomorrow' : `in ${days} days`;
}

export function FeaturedMap() {
  const [now] = useState(() => Date.now());
  const f = featuredRanked(now);
  const shelf = f.mapKind.startsWith('shelf:') ? shelfMap(f.mapKind.slice(6)) : undefined;
  return (
    <div className="featured-map">
      <small>This fortnight&rsquo;s ranked map</small>
      <b>{mapName(f.mapKind)}</b>
      {shelf && <span className="hint">{shelf.blurb}</span>}
      <small className="hint">
        Next: {mapName(f.next)}, {untilText(f.endsAt - now)}
      </small>
    </div>
  );
}
