/** Parts shared by the solo setup and the online lobby: the colour picker and bot level choices. Split out of Menus.tsx (D270). */
import { type BotLevel, BOT_LEVELS } from '@webtan/engine';
import { PLAYER_COLOR_NAMES } from '@webtan/protocol';
import { colorById } from './theme';

export const BOT_LEVEL_CHOICES = Object.keys(BOT_LEVELS) as BotLevel[];

export const COLOR_NAMES: readonly string[] = PLAYER_COLOR_NAMES;

/** Round colour swatches; the picked one is ringed. Colours used by other seats are marked but still clickable (they swap). */
export function ColorPicker({
  value,
  taken,
  onPick,
}: {
  value: number;
  taken: number[];
  onPick: (c: number) => void;
}) {
  return (
    <span className="color-picker" role="radiogroup" aria-label="Colour">
      {COLOR_NAMES.map((name, c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          title={taken.includes(c) && c !== value ? `${name} (swap with that seat)` : name}
          className={`swatch-btn ${c === value ? 'on' : ''} ${taken.includes(c) && c !== value ? 'taken' : ''}`}
          style={{ background: colorById(c) }}
          onClick={() => onPick(c)}
        />
      ))}
    </span>
  );
}
