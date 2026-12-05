/** Small pieces of the game screen: rail buttons, saved view prefs, the pass-and-play curtain and the tip bubble. Split out of Game.tsx (D270). */
import { useState, type ReactElement } from 'react';

export function RailButton({
  title,
  icon,
  onClick,
  on,
  help,
}: {
  help?: string;
  title: string;
  icon: ReactElement;
  onClick: () => void;
  on?: boolean;
}) {
  return (
    <button className={`rail-btn ${on ? 'on' : ''}`} aria-label={title} data-help={help} onClick={onClick}>
      {icon}
      <span className="rail-tip">{title}</span>
    </button>
  );
}

/** Small UI preferences; storage may be blocked (some iframes, private modes), so failures are ignored. */
export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePref(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // not remembered, still applied
  }
}

export const CURTAIN_KEY = 'webtan.curtain';

/** Pass-and-play curtain preference (New game screen); on unless switched off. */
export function curtainOn(): boolean {
  return readPref(CURTAIN_KEY) !== '0';
}

export function setCurtainOn(on: boolean) {
  writePref(CURTAIN_KEY, on ? '1' : '0');
}

/** Full-screen cover between two humans sharing one device, so nobody sees the next player's hand. */
export function PassCurtain({ name, color, onReady }: { name: string; color: string; onReady: () => void }) {
  return (
    <div className="pass-curtain" style={{ ['--pc' as string]: color }}>
      <div>
        <p>Pass the device to</p>
        <h2>{name}</h2>
        <button className="primary" autoFocus onClick={onReady}>
          I'm {name}: show my cards
        </button>
      </div>
    </div>
  );
}

/** On phones the tip is one line until tapped, so it never hides the board (owner 2026-12-01). */
export function TipBubble({ text, onHide }: { text: string | null; onHide: () => void }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <div className={open ? 'tip-bubble open' : 'tip-bubble'} role="status">
      <b>Tip</b>{' '}
      <span className="tip-text" onClick={() => setOpen(!open)}>
        {text}
      </span>
      <button onClick={onHide} aria-label="Hide tips" title="Turn tips off (back on in Settings)">
        Hide<span className="tip-more"> tips</span>
      </button>
    </div>
  );
}
