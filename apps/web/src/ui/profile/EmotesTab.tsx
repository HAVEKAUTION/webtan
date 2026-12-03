/**
 * The emote deck and collection (owner 2026-12-05: "like clash royale on the profile area where you select xyz
 * amount of emotes to then use in game, that way you can form a library an they still hold their rarity").
 * Up top the deck: the eight the in-game picker shows. Below, every emote by family, coloured by rarity; locked
 * ones say how to earn them. Tap an emote then a slot (or a slot then an emote) to swap it in.
 */
import { useState } from 'react';
import { EMOTES, type EmoteId } from '@webtan/protocol';
import {
  DECK_SIZE,
  EMOTE_FAMILIES,
  RARITY_NAME,
  emoteHint,
  emoteRarity,
  type Rarity,
} from '../../progress/emotes';
import { EmoteArt } from '../emotes';

const label = (id: EmoteId) => EMOTES.find((e) => e.id === id)?.label ?? id;

export function RarityGem({ rarity }: { rarity: Rarity }) {
  return <span className={`rarity-gem rar-${rarity}`}>{RARITY_NAME[rarity]}</span>;
}

export function EmotesTab({
  deck,
  owned,
  onDeck,
}: {
  deck: EmoteId[];
  owned: Set<EmoteId>;
  onDeck: (deck: EmoteId[]) => void;
}) {
  // what is waiting to be placed: an emote from the collection, or a deck slot to fill
  const [picked, setPicked] = useState<EmoteId | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const place = (id: EmoteId, at: number) => {
    const next = deck.slice();
    const from = next.indexOf(id);
    if (from >= 0) next[from] = next[at]!; // already in the deck: the two swap places
    next[at] = id;
    onDeck(next);
    setPicked(null);
    setSlot(null);
  };
  const tapSlot = (i: number) => {
    setHint(null);
    if (picked) place(picked, i);
    else setSlot(slot === i ? null : i);
  };
  const tapEmote = (id: EmoteId) => {
    if (!owned.has(id)) {
      setHint(`${label(id)}: ${emoteHint(id) ?? ''}`);
      return;
    }
    setHint(null);
    if (slot !== null) place(id, slot);
    else if (deck.length < DECK_SIZE && !deck.includes(id)) onDeck([...deck, id]);
    else setPicked(picked === id ? null : id);
  };
  const total = EMOTES.length;

  return (
    <div className="pf-emotes">
      <section className="pf-panel">
        <h2>Emote deck</h2>
        <p className="hint">
          {picked
            ? `Choose a slot for "${label(picked)}".`
            : slot !== null
              ? 'Now choose an emote below for that slot.'
              : `The ${DECK_SIZE} emotes you can use in a game. Tap one below, then a slot, to swap it in.`}
        </p>
        <div className={`emote-deck ${picked ? 'choosing' : ''}`}>
          {Array.from({ length: DECK_SIZE }, (_, i) => {
            const id = deck[i];
            return (
              <button
                key={i}
                className={`emote-card ${id ? `rar-${emoteRarity(id)}` : 'empty'} ${slot === i ? 'on' : ''}`}
                aria-label={id ? `Deck slot ${i + 1}: ${label(id)}` : `Deck slot ${i + 1}: empty`}
                aria-pressed={slot === i}
                onClick={() => tapSlot(i)}
              >
                {id && <EmoteArt id={id} size={58} />}
                <small>{id ? label(id) : 'Empty'}</small>
              </button>
            );
          })}
        </div>
        {(picked || slot !== null) && (
          <button
            className="ghost pf-emote-cancel"
            onClick={() => {
              setPicked(null);
              setSlot(null);
            }}
          >
            Cancel
          </button>
        )}
      </section>

      <section className="pf-panel">
        <h2>
          Collection ({owned.size}/{total})
        </h2>
        {hint && <p className="qc-hint">Locked. {hint}</p>}
        {EMOTE_FAMILIES.map((f) => (
          <div key={f.id} className="emote-family">
            <h3>
              {f.label}{' '}
              <small>
                {f.emotes.filter((id) => owned.has(id)).length}/{f.emotes.length}
              </small>
            </h3>
            <div className="emote-collection">
              {f.emotes.map((id) => {
                const have = owned.has(id);
                const r = emoteRarity(id);
                return (
                  <button
                    key={id}
                    className={`emote-card rar-${r} ${have ? '' : 'locked'} ${picked === id ? 'on' : ''}`}
                    aria-label={`${label(id)}, ${RARITY_NAME[r]}${have ? (deck.includes(id) ? ', in your deck' : '') : ', locked'}`}
                    aria-pressed={picked === id}
                    title={have ? label(id) : `Locked: ${emoteHint(id)}`}
                    onClick={() => tapEmote(id)}
                  >
                    <EmoteArt id={id} size={58} />
                    <small>{have ? label(id) : 'Locked'}</small>
                    <RarityGem rarity={r} />
                    {have && deck.includes(id) && <span className="emote-in-deck">In deck</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
