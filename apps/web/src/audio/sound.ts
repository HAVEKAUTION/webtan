/**
 * The one place that makes noise. Browsers only allow audio after the player has clicked or tapped, so the
 * audio context starts on the first gesture. Volumes persist in localStorage (guarded: iframes may block it).
 *
 * Music: the owner's own tracks. "The Governor's Court" plays on the menus, "Seaside Hymn" at the table; per-biome
 * playlists can follow (owner idea: each island type has its own mood), every biome falls back to the default.
 */
import type { GameEvent } from '@webtan/engine';
import { playSfx, startAmbience, type Sfx } from './synth';

export interface SoundSettings {
  /** 0..1 each */
  music: number;
  effects: number;
  ambience: number;
  muted: boolean;
}

const KEY = 'webtan.sound';
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const DEFAULTS: SoundSettings = { music: coarse ? 0 : 0.35, effects: 0.7, ambience: 0.5, muted: false };

const PLAYLISTS: Record<string, string[]> = {
  default: ['/audio/seaside-hymn.mp3'],
  menu: ['/audio/governors-court.mp3'],
};

function load(): SoundSettings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<SoundSettings>) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

class SoundSystem {
  settings = load();
  private ctx: AudioContext | null = null;
  private fx: GainNode | null = null;
  private amb: GainNode | null = null;
  private stopAmb: (() => void) | null = null;
  private wantAmbience = false;
  private music: HTMLAudioElement | null = null;
  /**
   * Music volume goes through Web Audio: phones (iOS Safari) ignore HTMLAudioElement.volume, which made the music
   * slider do nothing there (owner 2026-12-01). The element plays at full volume into this gain node.
   */
  private musicGain: GainNode | null = null;
  private wantMusic: string | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      this.ensure();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  private out: AudioNode | null = null;

  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return null;
    }
    this.out = masterOut(this.ctx);
    this.fx = this.ctx.createGain();
    this.amb = this.ctx.createGain();
    this.fx.connect(this.out);
    this.amb.connect(this.out);
    this.apply();
    if (this.wantAmbience) this.ambience(true);
    if (this.wantMusic) this.playMusic(this.wantMusic);
    return this.ctx;
  }

  private apply() {
    const s = this.settings;
    const on = s.muted ? 0 : 1;
    if (this.fx) this.fx.gain.value = s.effects * on;
    if (this.amb) this.amb.gain.value = s.ambience * 0.8 * on;
    if (this.musicGain) {
      this.musicGain.gain.cancelScheduledValues(0); // a fade cut short must not leave the music silent
      this.musicGain.gain.value = Math.min(1, s.music * on);
    } else if (this.music) this.music.volume = Math.min(1, s.music * on); // no Web Audio: best effort
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  set(patch: Partial<SoundSettings>) {
    this.settings = { ...this.settings, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings));
    } catch {
      // not saved, still applied
    }
    this.apply();
    if (this.music && this.settings.music > 0 && !this.settings.muted && this.music.paused)
      void this.music.play().catch(() => {});
    if (this.music && (this.settings.music === 0 || this.settings.muted) && !this.music.paused)
      this.music.pause();
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    for (const fn of this.listeners) fn();
  }

  play(s: Sfx) {
    if (this.settings.muted || this.settings.effects === 0) return;
    const ctx = this.ensure();
    if (ctx && this.fx && ctx.state === 'running') playSfx(ctx, this.fx, s);
  }

  ambience(on: boolean) {
    this.wantAmbience = on;
    if (!this.ctx || !this.amb) return;
    if (on && !this.stopAmb) this.stopAmb = startAmbience(this.ctx, this.amb);
    if (!on && this.stopAmb) {
      this.stopAmb();
      this.stopAmb = null;
    }
  }

  /** Starts (or keeps) the playlist for a biome; null stops the music. */
  setMusic(biome: string | null) {
    this.playMusic(biome === null ? null : (PLAYLISTS[biome] ?? PLAYLISTS.default!)[0]!);
  }

  private playMusic(src: string | null) {
    this.wantMusic = src;
    if (!src) {
      this.music?.pause();
      return;
    }
    if (!this.ctx) return; // starts on the first click
    if (!this.music) {
      this.music = new Audio();
      this.music.loop = true;
      this.music.preload = 'auto';
      // a loop shouldn't jump from the last note to the first (owner 2026-12-03, "rough"): fade out over the last
      // two seconds, and back in after the restart
      const el = this.music;
      let fading = false;
      el.addEventListener('timeupdate', () => {
        const g = this.musicGain;
        if (!g || !this.ctx || !Number.isFinite(el.duration)) return;
        const left = el.duration - el.currentTime;
        if (!fading && left < 2.2 && left > 0) {
          fading = true;
          const t = this.ctx.currentTime;
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(g.gain.value, t);
          g.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.3, left - 0.1));
        } else if (fading && el.currentTime < 1) {
          fading = false;
          const t = this.ctx.currentTime;
          const target = Math.min(1, this.settings.music * (this.settings.muted ? 0 : 1));
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(target, t + 1.5);
        }
      });
      try {
        const src = this.ctx.createMediaElementSource(this.music);
        this.musicGain = this.ctx.createGain();
        src.connect(this.musicGain);
        this.musicGain.connect(this.out ?? this.ctx.destination);
        this.music.volume = 1;
      } catch {
        this.musicGain = null; // falls back to element volume
      }
    }
    if (!this.music.src.endsWith(src)) {
      // a different track: fade the old one out briefly instead of cutting it off
      const g = this.musicGain;
      if (g && this.ctx && !this.music.paused) {
        const t = this.ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + 0.6);
        const el = this.music;
        setTimeout(() => {
          if (this.wantMusic !== src) return;
          g.gain.cancelScheduledValues(0);
          el.src = src;
          this.apply();
          if (this.settings.music > 0 && !this.settings.muted) void el.play().catch(() => {});
        }, 620);
        return;
      }
      this.music.src = src;
    }
    this.apply();
    if (this.settings.music > 0 && !this.settings.muted) void this.music.play().catch(() => {});
  }
}

export const sound = new SoundSystem();

/** Which sound an engine event makes (only fresh events; old ones from a loaded game stay quiet). */
export function eventSound(e: GameEvent): Sfx | null {
  switch (e.type) {
    case 'DiceRolled':
      return 'dice';
    case 'SettlementBuilt':
      return 'place';
    case 'CityBuilt':
      return 'city';
    case 'RoadBuilt':
      return 'road';
    case 'ResourcesProduced':
    case 'DevCardBought':
    case 'YearOfPlentyTaken':
      return 'card';
    case 'RobberMoved':
      return 'robber';
    case 'CardStolen':
    case 'MonopolyTaken':
      return 'steal';
    case 'TradeCompleted':
    case 'BankTraded':
      return 'trade';
    case 'AwardChanged':
    case 'DevCardPlayed':
      return 'chime';
    case 'GameWon':
      return 'win';
    default:
      return null;
  }
}

/**
 * Everything goes out through a gentle limiter, and on phones and tablets (small speakers, owner 2026-12-03:
 * "quiet on mobile/Discord") a boost after it: quiet sounds come up, loud ones can't distort.
 */
function masterOut(ctx: AudioContext): AudioNode {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.25;
  const boost = ctx.createGain();
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  boost.gain.value = touch ? 2.6 : 1.4;
  comp.connect(boost).connect(ctx.destination);
  return comp;
}
