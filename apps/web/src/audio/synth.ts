/**
 * Every sound effect and the island ambience, generated with the Web Audio API (owner 2026-12-01: free sounds
 * only). No audio files, so no licences and nothing to download. Each function schedules nodes on `out` and
 * cleans itself up when done.
 */

export type Sfx =
  | 'place'
  | 'city'
  | 'road'
  | 'dice'
  | 'card'
  | 'chime'
  | 'trade'
  | 'robber'
  | 'steal'
  | 'win'
  | 'click'
  | 'turn'
  | 'offer'
  | 'alert';

let noiseCache: { ctx: BaseAudioContext; white: AudioBuffer; brown: AudioBuffer } | null = null;

function noise(ctx: BaseAudioContext) {
  if (noiseCache?.ctx === ctx) return noiseCache;
  const len = ctx.sampleRate * 2;
  const white = ctx.createBuffer(1, len, ctx.sampleRate);
  const brown = ctx.createBuffer(1, len, ctx.sampleRate);
  const w = white.getChannelData(0);
  const b = brown.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const x = Math.random() * 2 - 1;
    w[i] = x;
    last = (last + 0.02 * x) / 1.02;
    b[i] = last * 3.5;
  }
  noiseCache = { ctx, white, brown };
  return noiseCache;
}

function noiseSource(ctx: BaseAudioContext, kind: 'white' | 'brown', loop = false) {
  const s = ctx.createBufferSource();
  s.buffer = loop ? loopNoise(ctx)[kind] : noise(ctx)[kind];
  s.loop = loop;
  return s;
}

/**
 * Makes `src` (length len + fade) loop without a seam: the extra `fade` samples past the end are blended into the
 * start (equal-power), so the last sample flows straight into the first. Pure, so it's tested (owner 2026-12-03:
 * the sea was "very rough": its 2-second noise loop clicked at every repeat).
 */
export function seamlessLoop(src: Float32Array, fade: number): Float32Array {
  const len = src.length - fade;
  const out = src.slice(0, len);
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    out[i] = src[i]! * Math.sin((k * Math.PI) / 2) + src[len + i]! * Math.cos((k * Math.PI) / 2);
  }
  return out;
}

let loopCache: { ctx: BaseAudioContext; white: AudioBuffer; brown: AudioBuffer } | null = null;

/** Long (8 s), seamless noise for the ambience loops: no click, and too long to hear the pattern repeat. */
function loopNoise(ctx: BaseAudioContext) {
  if (loopCache?.ctx === ctx) return loopCache;
  const len = ctx.sampleRate * 8;
  const fade = Math.floor(ctx.sampleRate * 0.5);
  const w = new Float32Array(len + fade);
  const b = new Float32Array(len + fade);
  let last = 0;
  for (let i = 0; i < len + fade; i++) {
    const x = Math.random() * 2 - 1;
    w[i] = x;
    last = (last + 0.02 * x) / 1.02;
    b[i] = last * 3.5;
  }
  const make = (data: Float32Array) => {
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    buf.getChannelData(0).set(seamlessLoop(data, fade));
    return buf;
  };
  loopCache = { ctx, white: make(w), brown: make(b) };
  return loopCache;
}

/** Glide a value to `target` from wherever it is now, never jumping (a jump is a click). */
function glide(p: AudioParam, target: number, t: number, timeConstant: number) {
  const hold = (p as AudioParam & { cancelAndHoldAtTime?: (t: number) => void }).cancelAndHoldAtTime;
  if (hold) hold.call(p, t);
  else {
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
  }
  p.setTargetAtTime(target, t, timeConstant);
}

/** A short wooden knock: a filtered noise tick plus a low body thump. */
function clack(ctx: AudioContext, out: AudioNode, t: number, freq: number, level = 1) {
  const n = noiseSource(ctx, 'white');
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.9 * level, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  n.connect(bp).connect(g).connect(out);
  n.start(t, Math.random(), 0.09);
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(freq / 8, t);
  o.frequency.exponentialRampToValueAtTime(freq / 14, t + 0.08);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.5 * level, t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(og).connect(out);
  o.start(t);
  o.stop(t + 0.12);
}

function bell(ctx: AudioContext, out: AudioNode, t: number, freq: number, level = 0.3, len = 1.2) {
  for (const [mul, amp] of [
    [1, 1],
    [2.01, 0.4],
    [3.02, 0.2],
  ] as const) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * mul;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level * amp, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len / mul);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len);
  }
}

function swish(ctx: AudioContext, out: AudioNode, t: number, level = 0.25, len = 0.18) {
  const n = noiseSource(ctx, 'white');
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(1800, t);
  f.frequency.exponentialRampToValueAtTime(5000, t + len);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(level, t + len * 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + len);
  n.connect(f).connect(g).connect(out);
  n.start(t, Math.random(), len + 0.05);
}

export function playSfx(ctx: AudioContext, out: AudioNode, s: Sfx) {
  const t = ctx.currentTime + 0.01;
  switch (s) {
    // build sounds (owner 2026-12-03: "build sounds"; D173): each piece its own, short enough not to tire
    case 'place':
      // a settlement: three hammer taps, then a small bright ping
      clack(ctx, out, t, 1250, 0.9);
      clack(ctx, out, t + 0.11, 1150, 0.75);
      clack(ctx, out, t + 0.22, 1050, 0.6);
      bell(ctx, out, t + 0.3, 880, 0.07, 0.45);
      return;
    case 'city':
      // a city: a heavy stone set down, then a short rising chord
      clack(ctx, out, t, 480, 1);
      clack(ctx, out, t + 0.05, 700, 0.7);
      bell(ctx, out, t + 0.18, 523, 0.06, 0.7);
      bell(ctx, out, t + 0.26, 659, 0.06, 0.7);
      bell(ctx, out, t + 0.34, 784, 0.07, 0.9);
      return;
    case 'road':
      // a road: a plank slid into place and knocked down
      swish(ctx, out, t, 0.12, 0.12);
      clack(ctx, out, t + 0.12, 1400, 0.7);
      clack(ctx, out, t + 0.17, 900, 0.4);
      return;
    case 'dice': {
      // two dice tumbling: a quick flurry of knocks that settles
      let at = t;
      for (let i = 0; i < 13; i++) {
        clack(ctx, out, at, 2200 + Math.random() * 1600, 0.55 * (1 - i / 15));
        at += 0.04 + Math.random() * 0.06 + i * 0.012;
      }
      return;
    }
    case 'card':
      swish(ctx, out, t);
      return;
    case 'chime':
      bell(ctx, out, t, 784, 0.22);
      bell(ctx, out, t + 0.12, 1175, 0.16);
      return;
    case 'trade':
      bell(ctx, out, t, 659, 0.18, 0.7);
      bell(ctx, out, t + 0.1, 988, 0.18, 0.9);
      return;
    case 'robber': {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(110, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.6, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.55);
      clack(ctx, out, t, 500, 0.8);
      return;
    }
    case 'steal':
      swish(ctx, out, t, 0.3, 0.14);
      bell(ctx, out, t + 0.08, 330, 0.12, 0.5);
      return;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => bell(ctx, out, t + i * 0.13, f, 0.2, 1.6));
      return;
    case 'alert': {
      // someone is close to winning: a low two-note horn, clearly different from every other sound
      for (const [f, at] of [
        [196, 0],
        [262, 0.32],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t + at);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(900, t + at);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(0.32, t + at + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.55);
        o.connect(lp).connect(g).connect(out);
        o.start(t + at);
        o.stop(t + at + 0.6);
      }
      return;
    }
    case 'click':
      clack(ctx, out, t, 2600, 0.25);
      return;
    case 'turn':
      // your turn: a warm rising fifth, clear but not a fanfare
      bell(ctx, out, t, 523, 0.2, 1.1);
      bell(ctx, out, t + 0.16, 784, 0.22, 1.4);
      return;
    case 'offer':
      // a trade offer for you: a light double knock and a bright note
      clack(ctx, out, t, 1300, 0.5);
      clack(ctx, out, t + 0.12, 1300, 0.45);
      bell(ctx, out, t + 0.24, 880, 0.16, 0.9);
      return;
  }
}

/**
 * The sea around the island: slow swells of brown noise that crash softly, gusts of wind, and now and then a
 * distant seagull. Returns a stop function.
 */
export function startAmbience(ctx: AudioContext, out: AudioNode): () => void {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  // everything fades in over a few seconds and out when stopped, never starts or stops dead
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
  master.connect(out);
  out = master;

  // waves
  const sea = noiseSource(ctx, 'brown', true);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 500;
  const seaGain = ctx.createGain();
  seaGain.gain.value = 0.15;
  sea.connect(lp).connect(seaGain).connect(out);
  sea.start();
  const wave = () => {
    const t = ctx.currentTime;
    const peak = 0.45 + Math.random() * 0.3;
    // swell up, then ebb away: smooth curves from wherever the last wave left off
    glide(seaGain.gain, peak, t, 0.8);
    seaGain.gain.setTargetAtTime(0.12, t + 2.4, 1.5);
    glide(lp.frequency, 1100, t, 0.8);
    lp.frequency.setTargetAtTime(420, t + 2.4, 1.3);
    // the crash: a soft hiss of foam at the top of the swell
    later(2300, () => swish(ctx, out, ctx.currentTime, 0.07 + Math.random() * 0.05, 1.8));
    later(6500 + Math.random() * 4000, wave);
  };
  wave();

  // wind
  const air = noiseSource(ctx, 'white', true);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 600;
  bp.Q.value = 0.7;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.01;
  air.connect(bp).connect(airGain).connect(out);
  air.start();
  const gust = () => {
    const t = ctx.currentTime;
    const peak = 0.04 + Math.random() * 0.06;
    const up = 2 + Math.random() * 2;
    glide(airGain.gain, peak, t, up / 3);
    airGain.gain.setTargetAtTime(0.01, t + up, 1.5 + Math.random());
    glide(bp.frequency, 700 + Math.random() * 400, t, 1);
    later(9000 + Math.random() * 14000, gust);
  };
  later(3000, gust);

  // a distant seagull, two or three cries
  const gull = () => {
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(out);
    const cries = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < cries; i++) {
      const t = ctx.currentTime + i * (0.35 + Math.random() * 0.1);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1500, t);
      o.frequency.exponentialRampToValueAtTime(950, t + 0.28);
      const vib = ctx.createOscillator();
      vib.frequency.value = 28;
      const vibAmt = ctx.createGain();
      vibAmt.gain.value = 40;
      vib.connect(vibAmt).connect(o.frequency);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1400;
      f.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.035, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.connect(f).connect(g).connect(pan);
      o.start(t);
      vib.start(t);
      o.stop(t + 0.32);
      vib.stop(t + 0.32);
    }
    later(25000 + Math.random() * 45000, gull);
  };
  later(12000, gull);

  return () => {
    for (const t of timers) clearTimeout(t);
    glide(master.gain, 0, ctx.currentTime, 0.25);
    sea.stop(ctx.currentTime + 1.5);
    air.stop(ctx.currentTime + 1.5);
  };
}
