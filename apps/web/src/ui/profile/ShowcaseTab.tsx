/** Profile > Showcase: calling card, emblem, title, theme and featured stats pickers. Split out of ProfileScreen.tsx (D270). */
import { useState, type ReactNode } from 'react';
import { RarityGem } from './EmotesTab';
import { PLAYER_COLOR_NAMES, checkText, textProblemMessage } from '@webtan/protocol';
import { ACHIEVEMENTS } from '../../progress/progress';
import type { loadProgress } from '../../progress/store';
import type { unlocks } from '../../progress/cosmetics';
import {
  ALL_TITLES,
  CARDS,
  EMBLEMS,
  STAT_KEYS,
  STAT_NAMES,
  statValue,
  rewardRarity,
  THEMES,
  THEME_IDS,
  unlockHint,
  type CardId,
  type EmblemId,
  type Reward,
  type Showcase,
  type StatKey,
} from '../../progress/cosmetics';
import type { Rarity } from '../../progress/emotes';
import { CallingCard } from './CallingCard';
import { Emblem } from './Emblem';
import { ColorPicker } from '../Menus';
import { CheckIcon, StarIcon } from '../icons';
import { colorById } from '../theme';

export function ShowcaseTab({
  showcase,
  progress,
  u,
  name,
  color,
  onName,
  onNameDone,
  nameError,
  onColor,
  choose,
}: {
  showcase: Showcase;
  progress: ReturnType<typeof loadProgress>;
  u: ReturnType<typeof unlocks>;
  name: string;
  color: number;
  onName: (n: string) => void;
  onNameDone: (n: string) => void;
  nameError: string;
  onColor: (c: number) => void;
  choose: (p: Partial<Showcase>) => void;
}) {
  const gotAch = ACHIEVEMENTS.filter((a) => a.id in progress.achievements);
  const problem = name.trim() ? checkText(name, 'name') : null;
  const nameProblem = problem ? textProblemMessage(problem) + ' Online, others would see "Player".' : null;
  const toggleFeatured = (id: string) => {
    const has = showcase.featured.includes(id);
    if (has) choose({ featured: showcase.featured.filter((x) => x !== id) });
    else if (showcase.featured.length < 3) choose({ featured: [...showcase.featured, id] });
  };
  const setStat = (slot: number, key: StatKey) => {
    const stats = showcase.stats.slice();
    stats[slot] = key;
    choose({ stats });
  };
  return (
    <div className="pf-showcase">
      <section className="pf-panel pf-preview">
        <h2>How others see you</h2>
        <div className="pf-stat-row">
          {showcase.stats.map((k) => (
            <div key={k} className="pf-stat">
              <b>{statValue(progress, k)}</b>
              <small>{STAT_NAMES[k]}</small>
            </div>
          ))}
        </div>
        <div className="pf-featured">
          {(gotAch.length ? [0, 1, 2] : [0]).map((i) => {
            const a = ACHIEVEMENTS.find((x) => x.id === showcase.featured[i]);
            return a ? (
              <div key={i} className="pf-feat got">
                <StarIcon size={26} />
                <b>{a.title}</b>
              </div>
            ) : (
              <div key={i} className="pf-feat empty">
                {gotAch.length ? 'Pick an achievement below' : 'Earn achievements to show them here'}
              </div>
            );
          })}
        </div>
      </section>

      <section className="pf-panel">
        <h2>You</h2>
        <div className="pf-you">
          <label className="field">
            <span>Name</span>
            <input
              value={name}
              maxLength={20}
              placeholder="e.g. Sam"
              aria-invalid={!!nameProblem}
              onChange={(e) => onName(e.target.value)}
              onBlur={(e) => onNameDone(e.target.value)}
            />
            {(nameProblem || nameError) && <small className="error">{nameProblem || nameError}</small>}
          </label>
          <div className="field">
            <span>Colour ({PLAYER_COLOR_NAMES[color] ?? ''})</span>
            <ColorPicker value={color} taken={[]} onPick={onColor} />
          </div>
        </div>
      </section>

      <Picker title="Calling card">
        {(Object.keys(CARDS) as CardId[]).map((id) => {
          const open = u.cards.has(id);
          return (
            <PickTile
              key={id}
              on={showcase.card === id}
              open={open}
              label={CARDS[id]}
              hint={unlockHint({ kind: 'card', id })}
              rarity={rewardRarity({ kind: 'card', id })}
              onPick={() => choose({ card: id })}
              wide
            >
              <CallingCard id={id} className="pf-mini-card" />
            </PickTile>
          );
        })}
      </Picker>

      <Picker title="Profile theme">
        {THEME_IDS.map((id) => (
          <PickTile
            key={id}
            on={showcase.theme === id}
            open={u.themes.has(id)}
            label={THEMES[id].name}
            hint={THEMES[id].hint}
            rarity={THEMES[id].rarity}
            onPick={() => choose({ theme: id })}
          >
            <span className={`pf-theme-swatch theme-${id}`} aria-hidden="true" />
          </PickTile>
        ))}
      </Picker>

      <Picker title="Emblem">
        {(Object.keys(EMBLEMS) as EmblemId[]).map((id) => (
          <PickTile
            key={id}
            on={showcase.emblem === id}
            open={u.emblems.has(id)}
            label={EMBLEMS[id]}
            hint={unlockHint({ kind: 'emblem', id })}
            rarity={rewardRarity({ kind: 'emblem', id })}
            onPick={() => choose({ emblem: id })}
          >
            <Emblem id={id} size={52} color={colorById(color)} />
          </PickTile>
        ))}
      </Picker>

      <Picker title="Title">
        {ALL_TITLES.map((t) => (
          <PickTile
            key={t}
            on={showcase.title === t}
            open={u.titles.has(t)}
            label={t}
            hint={unlockHint({ kind: 'title', id: t })}
            rarity={rewardRarity({ kind: 'title', id: t })}
            onPick={() => choose({ title: t })}
            text
          />
        ))}
      </Picker>

      <Picker title={`Featured achievements (${showcase.featured.length}/3)`}>
        {gotAch.length === 0 && <p className="hint">Achievements you earn can be pinned here.</p>}
        {gotAch.map((a) => (
          <PickTile
            key={a.id}
            on={showcase.featured.includes(a.id)}
            open
            label={a.title}
            hint={a.how}
            onPick={() => toggleFeatured(a.id)}
            text
          />
        ))}
      </Picker>

      <FeaturedStats progress={progress} chosen={showcase.stats} onSet={setStat} />
    </div>
  );
}

/**
 * Featured stats (owner 2026-12-01: show the stats you could pick). The slots up top; every stat below as a
 * tile with your current value. Choose a slot, then a tile, and the tile goes into that slot.
 */
export function FeaturedStats({
  progress,
  chosen,
  onSet,
}: {
  progress: ReturnType<typeof loadProgress>;
  chosen: StatKey[];
  onSet: (slot: number, key: StatKey) => void;
}) {
  const [slot, setSlot] = useState(0);
  return (
    <section className="pf-panel">
      <h2>Featured stats</h2>
      <p className="hint">Choose a slot, then the stat to show in it.</p>
      <div className="pf-stat-slots">
        {chosen.map((k, i) => (
          <button key={i} className={`pf-stat-slot ${slot === i ? 'on' : ''}`} onClick={() => setSlot(i)}>
            <small>Slot {i + 1}</small>
            <b>{statValue(progress, k)}</b>
            <span>{STAT_NAMES[k]}</span>
          </button>
        ))}
      </div>
      <div className="pf-stat-grid">
        {STAT_KEYS.map((k) => {
          const inSlot = chosen.indexOf(k);
          return (
            <button
              key={k}
              className={`pf-stat-tile ${inSlot >= 0 ? 'used' : ''}`}
              onClick={() => onSet(slot, k)}
              aria-label={`${STAT_NAMES[k]}: ${statValue(progress, k)}${inSlot >= 0 ? `, in slot ${inSlot + 1}` : ''}`}
              title={inSlot >= 0 ? `Showing in slot ${inSlot + 1}` : `Show in slot ${slot + 1}`}
            >
              <b>{statValue(progress, k)}</b>
              <span>{STAT_NAMES[k]}</span>
              {inSlot >= 0 && <i className="pf-slot-tag">{inSlot + 1}</i>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Picker({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pf-panel">
      <h2>{title}</h2>
      <div className="pf-picks">{children}</div>
    </section>
  );
}

export function PickTile({
  on,
  open,
  label,
  hint,
  onPick,
  children,
  wide,
  text,
  rarity,
}: {
  rarity?: Rarity;
  on: boolean;
  open: boolean;
  label: string;
  hint: string;
  onPick: () => void;
  children?: ReactNode;
  wide?: boolean;
  text?: boolean;
}) {
  return (
    <button
      className={`pf-pick ${on ? 'on' : ''} ${open ? '' : 'locked'} ${wide ? 'wide' : ''} ${text ? 'text' : ''} ${rarity ? `rar-${rarity}` : ''}`}
      disabled={!open}
      onClick={onPick}
      title={open ? label : `${label}: ${hint}`}
      aria-pressed={on}
    >
      {children}
      <span className="pf-pick-label">{label}</span>
      {rarity && <RarityGem rarity={rarity} />}
      {!open && <small>{hint}</small>}
      {on && (
        <span className="pf-pick-check">
          <CheckIcon size={16} />
        </span>
      )}
    </button>
  );
}

// ------------------------------------------------------------------ voyage (rewards track)

export function RewardArt({ r }: { r: Reward }) {
  if (r.kind === 'card') return <CallingCard id={r.id} className="pf-mini-card" />;
  if (r.kind === 'emblem') return <Emblem id={r.id} size={54} />;
  return <span className="pf-title-art">{r.id}</span>;
}
