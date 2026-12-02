/**
 * The one place that makes noise. Browsers only allow audio after the player has clicked or tapped, so the
 * audio context starts on the first gesture. Volumes persist in localStorage (guarded: iframes may block it).
 *
 * Music: the owner's own tracks. "The Governor's Court" plays on the menus, "Seaside Hymn" at the table; per-biome
 * playlists can follow (owner idea: each island type has its own mood), every biome falls back to the default.
 */
import type { GameEvent } from '@webtan/engine';
import { playSfx, startAmbience, type Sfx } from './synth';
import { MusicDeck } from './musicDeck';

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

/**
 * Tracks by name, no extension (owner 2026-12-04: as little data and power as possible). Each exists twice:
 * Opus 48 kbps in WebM (~1.4 MB for 3.5 minutes) where the device can play it, else AAC 64 kbps (~1.6 MB) for older
 * iPhones and Discord's iOS app. The 190 kbps originals stay out of the build (docs/MUSIC.md: how to encode).
 */
const PLAYLISTS: Record<string, string[]> = {
  default: ['/audio/seaside-hymn'],
  menu: ['/audio/governors-court'],
};

let ext: string | null = null;
/** The best format this device plays: `.webm` (Opus) or `.m4a` (AAC). */
export function musicFile(name: string): string {
  if (ext === null) {
    const probe = typeof Audio !== 'undefined' ? new Audio() : null;
    // Apple's engine (Safari, every iPhone browser, Discord on iOS) can claim Opus and then stall: AAC there
    const apple = typeof navigator !== 'undefined' && navigator.vendor === 'Apple Computer, Inc.';
    ext = !apple && probe?.canPlayType('audio/webm; codecs="opus"') ? '.webm' : '.m4a';
  }
  return name + ext;
}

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
  /** Seamless looping music (two cross-fading players, musicDeck.ts); null until the first tap. */
  private deck: MusicDeck | null = null;
  /** Fallback when Web Audio can't take the music: one plain looping player. */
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
    this.deck?.prime(); // inside the first tap: lets the spare player start by itself later (phones)
    return this.ctx;
  }

  private apply() {
    const s = this.settings;
    const on = s.muted ? 0 : 1;
    if (this.fx) this.fx.gain.value = s.effects * on;
    if (this.amb) this.amb.gain.value = s.ambience * 0.6 * on; // sits under the game sounds (owner 2026-12-04)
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
    const audible = this.settings.music > 0 && !this.settings.muted;
    if (audible && this.wantMusic) {
      if (this.deck) this.deck.play(this.wantMusic);
      else if (this.music?.paused) void this.music.play().catch(() => {});
    }
    if (!audible) {
      this.deck?.pause();
      this.music?.pause();
    }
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
    this.playMusic(biome === null ? null : musicFile((PLAYLISTS[biome] ?? PLAYLISTS.default!)[0]!));
  }

  private playMusic(src: string | null) {
    this.wantMusic = src;
    if (!src) {
      this.deck?.pause();
      this.music?.pause();
      return;
    }
    if (!this.ctx) return; // starts on the first click
    const audible = this.settings.music > 0 && !this.settings.muted;
    if (!this.deck && !this.music) {
      try {
        this.musicGain = this.ctx.createGain();
        this.musicGain.connect(this.out ?? this.ctx.destination);
        this.deck = new MusicDeck(this.ctx, this.musicGain);
      } catch {
        this.deck = null;
        this.musicGain = null;
        this.music = new Audio();
        this.music.loop = true;
      }
      this.apply();
    }
    if (this.deck) {
      if (audible) this.deck.play(src);
      return;
    }
    const el = this.music!;
    if (!el.src.endsWith(src)) el.src = src;
    if (audible) void el.play().catch(() => {});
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
