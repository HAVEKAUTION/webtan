/**
 * Small rule extras (custom matches item 9, D220), inside More options in solo and in the host's lobby:
 * 2 and 12 paying together, starting resources from both settlements, and the table's own development deck.
 */
import { DEV_CARDS, DEV_DECK_COUNTS, LARGE_DEV_DECK_COUNTS, type DevCard } from '@webtan/engine';
import { Select } from './Select';

export interface ExtraRules {
  pairedExtremes: boolean;
  startingResources: 'second' | 'both';
  devCardMix: Record<DevCard, number> | null;
  seatBidding: boolean;
}

const CARD_NAMES: Record<DevCard, string> = {
  knight: 'Knight',
  roadBuilding: 'Road Building',
  yearOfPlenty: 'Year of Plenty',
  monopoly: 'Monopoly',
  victoryPoint: 'Victory Point',
};

export function RuleExtras({
  value,
  players,
  onChange,
}: {
  value: ExtraRules;
  players: number;
  onChange: (v: Partial<ExtraRules>) => void;
}) {
  const standard = players > 4 ? LARGE_DEV_DECK_COUNTS : DEV_DECK_COUNTS;
  const deck = value.devCardMix;
  const total = deck ? DEV_CARDS.reduce((a, k) => a + deck[k], 0) : 0;
  return (
    <>
      {players === 2 && (
        <label title="Going first is a big edge between two players. Each player secretly bids extra points they will play to, to go first; the higher bid starts.">
          First seat{' '}
          <Select
            value={value.seatBidding ? 'bid' : 'random'}
            onChange={(e) => onChange({ seatBidding: e.target.value === 'bid' })}
          >
            <option value="random">Chosen at random (standard)</option>
            <option value="bid">Players bid points for it</option>
          </Select>
        </label>
      )}
      <label title="The 2 and 12 tiles rarely pay. With this on, a roll of 2 or 12 pays both kinds of tile.">
        2 and 12{' '}
        <Select
          value={value.pairedExtremes ? 'yes' : 'no'}
          onChange={(e) => onChange({ pairedExtremes: e.target.value === 'yes' })}
        >
          <option value="no">Pay on their own (standard)</option>
          <option value="yes">Pay together</option>
        </Select>
      </label>
      <label title="Standard: only your second settlement pays at the start. Both: your first one pays too, for a faster start.">
        Starting resources{' '}
        <Select
          value={value.startingResources}
          onChange={(e) => onChange({ startingResources: e.target.value as 'second' | 'both' })}
        >
          <option value="second">From the second settlement (standard)</option>
          <option value="both">From both settlements</option>
        </Select>
      </label>
      <label title="Choose how many of each development card are in the deck">
        Development deck{' '}
        <Select
          value={deck ? 'own' : 'standard'}
          onChange={(e) => onChange({ devCardMix: e.target.value === 'own' ? { ...standard } : null })}
        >
          <option value="standard">Standard ({DEV_CARDS.reduce((a, k) => a + standard[k], 0)} cards)</option>
          <option value="own">Your own mix</option>
        </Select>
      </label>
      {deck && (
        <div className="deck-mix">
          {DEV_CARDS.map((k) => (
            <label key={k}>
              {CARD_NAMES[k]}
              <input
                type="number"
                min={0}
                max={25}
                value={deck[k]}
                onChange={(e) => {
                  const n = Math.max(0, Math.min(25, Math.floor(Number(e.target.value) || 0)));
                  const next = { ...deck, [k]: n };
                  if (DEV_CARDS.reduce((a, c) => a + next[c], 0) <= 50) onChange({ devCardMix: next });
                }}
              />
            </label>
          ))}
          <small className="hint">{total} cards (at most 50)</small>
        </div>
      )}
    </>
  );
}
