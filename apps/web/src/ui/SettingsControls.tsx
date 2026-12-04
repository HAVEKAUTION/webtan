/**
 * The settings controls, shared by the main menu's Settings, the in-game menu and the in-game sound panel, so
 * every place shows the same choices and stays in step (each control follows a small store).
 */
import { useSyncExternalStore } from 'react';
import { sound, type SoundSettings } from '../audio/sound';
import { motion, type MotionChoice as MotionChoiceT } from './motion';
import { tips, autoRoll } from './prefs';
import { USER_MAX, USER_MIN, uiSize } from '../uiScale';
import { COLORBLIND_PLAYERS, colorBlind, colorById, setColorBlind } from './theme';
import { useState } from 'react';
import { Select } from './Select';

/** Music, game sounds, sea and wind, and mute: the main menu's Settings and the in-game sound panel share it. */
export function SoundSliders() {
  const s = useSyncExternalStore(
    (fn) => sound.subscribe(fn),
    () => sound.settings,
  );
  const slider = (key: 'music' | 'effects' | 'ambience', label: string) => (
    <label className="slider">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={s[key]}
        onChange={(e) => sound.set({ [key]: Number(e.target.value) } as Partial<SoundSettings>)}
      />
      <span className="slider-val">{Math.round(s[key] * 100)}</span>
    </label>
  );
  return (
    <>
      {slider('music', 'Music')}
      {slider('effects', 'Game sounds')}
      {slider('ambience', 'Sea and wind')}
      <label className="check">
        <input type="checkbox" checked={s.muted} onChange={(e) => sound.set({ muted: e.target.checked })} />{' '}
        Mute everything
      </label>
    </>
  );
}

/** Sea, boats and animations: follow the device, always full, or still (ui/motion.ts). */
export function MotionChoice() {
  const c = useSyncExternalStore(motion.subscribe, () => motion.choice);
  return (
    <div className="field">
      <label className="slider">
        <span>Motion</span>
        <Select value={c} onChange={(e) => motion.set(e.target.value as MotionChoiceT)}>
          <option value="auto">Follow device</option>
          <option value="full">Full</option>
          <option value="still">Still</option>
        </Select>
      </label>
      {c === 'auto' && motion.systemReduce && (
        <p className="hint">
          This device asks for less motion, so the sea and boats hold still. Pick Full to bring them to life.
        </p>
      )}
    </div>
  );
}

/** Colour-blind friendly player colours, with a preview of the seven colours. */
export function ColorBlindSwitch() {
  const [on, setOn] = useState(colorBlind);
  return (
    <label
      className="check"
      title="Player colours chosen to stay distinct for red-green and blue-yellow colour blindness"
    >
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          setColorBlind(e.target.checked);
          setOn(e.target.checked);
        }}
      />{' '}
      Colour-blind friendly colours
      <span className="cb-preview">
        {COLORBLIND_PLAYERS.map((c, i) => (
          <i key={i} style={{ background: on ? c : colorById(i) }} />
        ))}
      </span>
    </label>
  );
}

export function TipsSwitch() {
  const on = useSyncExternalStore(tips.subscribe, () => tips.on);
  return (
    <label className="check" title="Hints about what you can do, and marks on corners where you can't build">
      <input type="checkbox" checked={on} onChange={(e) => tips.set(e.target.checked)} /> Beginner tips
    </label>
  );
}

/** Quicker turns (D229): the game rolls for you, unless you hold a Knight you might want to play first. */
export function AutoRollSwitch() {
  const on = useSyncExternalStore(autoRoll.subscribe, () => autoRoll.on);
  return (
    <label
      className="check"
      title="Your dice roll by themselves at the start of your turn, unless you hold a Knight"
    >
      <input type="checkbox" checked={on} onChange={(e) => autoRoll.set(e.target.checked)} /> Roll for me
    </label>
  );
}

/** Interface size (owner 2026-12-04): bigger or smaller menus and HUD, on top of the size picked for this screen. */
export function UiSizeSlider() {
  const user = useSyncExternalStore(uiSize.subscribe, () => uiSize.user);
  const zoom = useSyncExternalStore(uiSize.subscribe, () => uiSize.zoom);
  return (
    <div className="field">
      <label className="slider">
        <span>Interface size</span>
        <input
          type="range"
          min={USER_MIN}
          max={USER_MAX}
          step={0.05}
          value={user}
          onChange={(e) => uiSize.set(Number(e.target.value))}
        />
        <span className="slider-val">{Math.round(user * 100)}</span>
      </label>
      {user > 1 && zoom < user - 0.04 && (
        <p className="hint">
          This screen is at its biggest: there isn't room for more without things overlapping.
        </p>
      )}
    </div>
  );
}
