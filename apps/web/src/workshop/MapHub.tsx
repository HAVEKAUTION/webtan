/**
 * The Map workshop (owner 2026-12-05: "finding the map builder isn't very easy ... one place where you're able to see
 * other player made maps, the weekly maps and the map builder"; D256). One screen from the main menu with:
 * This week (the three featured maps: this fortnight's ranked map, this week's cup map, the most liked players'
 * map), Players' maps, the Map shelf (the named islands), My islands, and Build (the map builder).
 * Every map can be played against bots from here.
 */
import { useEffect, useState } from 'react';
import { SHELF, encodeMap, finishDraft, type MapKind } from '@webtan/engine';
import { featuredRanked, mapName, weeklyCup, type PublishedMap } from '@webtan/protocol';
import { MapCard, draftCells, thumbCells } from '../ui/MapPicker';
import { PlayersMaps, dealCode, loadShelf } from './PlayersMaps';
import { savedMaps } from './store';

type Tab = 'week' | 'players' | 'shelf' | 'mine';

const until = (t: number) => {
  const days = Math.max(1, Math.ceil((t - Date.now()) / 86_400_000));
  return `${days} day${days === 1 ? '' : 's'} left`;
};

export function MapHub({
  onBack,
  onBuild,
  onPlayKind,
  onPlayCode,
}: {
  onBack: () => void;
  /** Open the map builder (with an island from My islands, or a fresh one). */
  onBuild: (savedId?: string) => void;
  onPlayKind: (kind: MapKind) => void;
  onPlayCode: (code: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('week');
  const [now] = useState(() => Date.now());
  const ranked = featuredRanked(now);
  const cup = weeklyCup(now);
  const [top, setTop] = useState<PublishedMap | null | 'none'>(null);
  const mine = savedMaps();

  useEffect(() => {
    let live = true;
    loadShelf('top').then(
      (s) => live && setTop(s.maps[0] ?? 'none'),
      () => live && setTop('none'),
    );
    return () => {
      live = false;
    };
  }, []);

  const tabs: [Tab, string][] = [
    ['week', 'This week'],
    ['players', 'Players’ maps'],
    ['shelf', 'Map shelf'],
    ['mine', `My islands (${mine.length})`],
  ];

  return (
    <div className="menu map-hub">
      <header className="map-hub-head">
        <button onClick={onBack}>‹ Back</button>
        <h2>Map workshop</h2>
        <button className="primary" onClick={() => onBuild()}>
          Build an island
        </button>
      </header>
      <div className="settings-tabs" role="tablist" aria-label="Maps">
        {tabs.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'week' && (
        <div className="map-grid">
          <MapCard
            name={`Ranked: ${mapName(ranked.mapKind)}`}
            blurb="The map every ranked game is played on this fortnight. Practise it against bots."
            meta={until(ranked.endsAt)}
            cells={thumbCells(ranked.mapKind)}
            on={false}
            onPick={() => onPlayKind(ranked.mapKind)}
          />
          <MapCard
            name={`${cup.name}: ${mapName(cup.mapKind)}`}
            blurb="This week's cup map. Try it here, then enter the cup in Multiplayer."
            meta={until(cup.endsAt)}
            cells={thumbCells(cup.mapKind)}
            on={false}
            onPick={() => onPlayKind(cup.mapKind)}
          />
          {top && top !== 'none' ? (
            <MapCard
              name={`Players’ pick: ${top.name}`}
              blurb={`The most liked island players made, by ${top.author}.`}
              meta={`${top.likes} like${top.likes === 1 ? '' : 's'}`}
              cells={draftCells(top.draft.tiles)}
              on={false}
              onPick={() => {
                const code = dealCode(top.draft, `hub-${top.id}`);
                if (code) onPlayCode(code);
              }}
            />
          ) : (
            <p className="hint">
              {top === null
                ? 'Looking for the players’ favourite...'
                : 'No players’ islands yet: build one and publish it to be the first.'}
            </p>
          )}
        </div>
      )}

      {tab === 'players' && <PlayersMaps onPlay={onPlayCode} onOpen={() => onBuild()} />}

      {tab === 'shelf' && (
        <div className="map-grid">
          {SHELF.map((m) => (
            <MapCard
              key={m.id}
              name={m.name}
              blurb={m.blurb}
              meta={`${m.players[0]}-${m.players[1]} players`}
              cells={thumbCells(`shelf:${m.id}` as MapKind)}
              on={false}
              onPick={() => onPlayKind(`shelf:${m.id}` as MapKind)}
            />
          ))}
        </div>
      )}

      {tab === 'mine' && (
        <>
          {mine.length === 0 && <p className="hint">Islands you build and save appear here.</p>}
          <ul className="workshop-list">
            {mine.map((m) => (
              <li key={m.id}>
                <span className="workshop-open">
                  <b>{m.draft.name || 'My island'}</b>
                  <small>{m.draft.tiles.length} tiles</small>
                </span>
                <button
                  onClick={() => {
                    const dealt = finishDraft(m.draft, `hub-${Date.now()}`).map;
                    if (dealt) onPlayCode(encodeMap(dealt));
                  }}
                >
                  Play
                </button>
                <button onClick={() => onBuild(m.id)}>Edit</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
