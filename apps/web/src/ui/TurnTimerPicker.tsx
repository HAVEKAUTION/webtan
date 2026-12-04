/**
 * The turn timer (owner 2026-12-05: "allow in seconds and minutes ... set your own times"; D255): quick picks
 * plus Custom, a number with seconds or minutes. The server accepts 15 s to 30 minutes (protocol isTurnSeconds).
 */
import { useState } from 'react';
import {
  TURN_SECONDS_CHOICES,
  TURN_SECONDS_MAX,
  TURN_SECONDS_MIN,
  formatTurnSeconds,
  isTurnSeconds,
} from '@webtan/protocol';
import { Select } from './Select';

const CUSTOM = 'custom';

export function TurnTimerPicker({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  const preset = (TURN_SECONDS_CHOICES as readonly number[]).includes(value);
  const [custom, setCustom] = useState(!preset);
  const [unit, setUnit] = useState<'s' | 'min'>(value >= 60 && value % 60 === 0 ? 'min' : 's');
  const [text, setText] = useState(value ? String(unit === 'min' ? value / 60 : value) : '');
  const [error, setError] = useState('');

  const apply = (raw: string, u: 's' | 'min') => {
    const n = Number(raw.replace(',', '.'));
    const seconds = Math.round(u === 'min' ? n * 60 : n);
    if (!raw.trim() || !Number.isFinite(n) || !isTurnSeconds(seconds) || seconds === 0) {
      setError(`From ${TURN_SECONDS_MIN} seconds to ${TURN_SECONDS_MAX / 60} minutes.`);
      return;
    }
    setError('');
    onChange(seconds);
  };

  return (
    <span className="turn-timer">
      <Select
        aria-label="Turn timer"
        value={custom ? CUSTOM : String(value)}
        onChange={(e) => {
          if (e.target.value === CUSTOM) {
            setCustom(true);
            if (value === 0) {
              setUnit('s');
              setText('45');
              onChange(45);
            }
            return;
          }
          setCustom(false);
          setError('');
          onChange(Number(e.target.value));
        }}
      >
        {TURN_SECONDS_CHOICES.map((t) => (
          <option key={t} value={t}>
            {formatTurnSeconds(t)}
          </option>
        ))}
        <option value={CUSTOM}>Custom...</option>
      </Select>
      {custom && (
        <span className="turn-timer-custom">
          <input
            type="number"
            inputMode="decimal"
            aria-label="Turn time"
            min={unit === 'min' ? 0.25 : TURN_SECONDS_MIN}
            max={unit === 'min' ? TURN_SECONDS_MAX / 60 : TURN_SECONDS_MAX}
            step={unit === 'min' ? 0.5 : 5}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              apply(e.target.value, unit);
            }}
          />
          <Select
            aria-label="Turn time unit"
            value={unit}
            onChange={(e) => {
              const u = e.target.value as 's' | 'min';
              // keep the same time when switching units
              const n = Number(text);
              const next = Number.isFinite(n) && text ? (u === 'min' ? n / 60 : n * 60) : NaN;
              const shown = Number.isFinite(next) ? String(Math.round(next * 100) / 100) : text;
              setUnit(u);
              setText(shown);
              apply(shown, u);
            }}
          >
            <option value="s">seconds</option>
            <option value="min">minutes</option>
          </Select>
          {error && <small className="error">{error}</small>}
        </span>
      )}
    </span>
  );
}
