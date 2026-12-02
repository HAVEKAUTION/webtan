/**
 * Music that loops without a seam (owner 2026-12-04: "you can hear it fade out/stop then abruptly start again").
 * Two players, like a DJ's two decks: a few seconds before the playing copy ends, the other copy starts from the
 * top and the two cross-fade, so the music never dips or restarts with a jump. Changing track cross-fades the same
 * way. Each player goes through its own gain into `out` (the music volume), because phones ignore element volume.
 */

/** Seconds of overlap when a track loops into itself. */
export const LOOP_FADE = 4;
/** Seconds of overlap when the track changes (menu to table). */
const SWITCH_FADE = 1.2;

/** Should the playing copy hand over to the other deck now? (pure, tested) */
export function timeToHandOver(duration: number, current: number, fade = LOOP_FADE): boolean {
  return Number.isFinite(duration) && duration > fade * 3 && duration - current <= fade;
}

interface Deck {
  el: HTMLAudioElement;
  gain: GainNode;
}

export class MusicDeck {
  private decks: [Deck, Deck];
  private live = 0;
  private src: string | null = null;
  private handing = false;
  private timers = new Set<ReturnType<typeof setTimeout>>();

  constructor(
    private ctx: AudioContext,
    out: AudioNode,
  ) {
    const make = (): Deck => {
      const el = new Audio();
      el.preload = 'auto';
      el.loop = true; // a safety net: if the other deck can't start, this one at least keeps going
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain).connect(out);
      el.addEventListener('timeupdate', () => this.tick(el));
      return { el, gain };
    };
    this.decks = [make(), make()];
  }

  /**
   * Phones only let a player start by itself after it has once been started by a tap. Called from the first tap
   * (SoundSystem.ensure), it starts and stops the spare deck silently so it may take over later.
   */
  prime() {
    const spare = this.decks[1 - this.live]!.el;
    if (!spare.src && this.src) spare.src = this.src;
    void spare
      .play()
      .then(() => spare.pause())
      .catch(() => {});
  }

  play(src: string) {
    if (src === this.src) {
      const d = this.decks[this.live]!;
      if (d.el.paused) {
        this.fade(d, 1, 0.4);
        void d.el.play().catch(() => {});
      }
      return;
    }
    const first = this.src === null;
    this.src = src;
    if (first) {
      const d = this.decks[this.live]!;
      d.el.src = src;
      d.gain.gain.value = 1;
      void d.el.play().catch(() => {});
      this.prime(); // usually inside a tap (first sound, or the music slider): unlock the spare deck too
      return;
    }
    this.swap(src, 0, SWITCH_FADE);
  }

  pause() {
    for (const d of this.decks) d.el.pause();
  }

  private tick(el: HTMLAudioElement) {
    const d = this.decks[this.live]!;
    if (el !== d.el || this.handing || el.paused) return;
    if (timeToHandOver(el.duration, el.currentTime)) this.swap(this.src!, 0, el.duration - el.currentTime);
  }

  /** Start `src` on the spare deck from `at` seconds and cross-fade to it over `fade` seconds. */
  private swap(src: string, at: number, fade: number) {
    const from = this.decks[this.live]!;
    const to = this.decks[1 - this.live]!;
    this.handing = true;
    if (!to.el.src.endsWith(src)) to.el.src = src;
    to.el.currentTime = at;
    to.gain.gain.cancelScheduledValues(0);
    to.gain.gain.value = 0;
    void to.el.play().then(
      () => {
        this.live = 1 - this.live;
        this.fade(to, 1, fade);
        this.fade(from, 0, fade);
        this.later(fade * 1000 + 300, () => {
          from.el.pause();
          this.handing = false;
        });
      },
      () => {
        this.handing = false; // the phone refused: the playing copy simply loops on its own
      },
    );
  }

  private fade(d: Deck, to: number, seconds: number) {
    const t = this.ctx.currentTime;
    const g = d.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(to, t + Math.max(0.05, seconds));
  }

  private later(ms: number, fn: () => void) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
  }
}
