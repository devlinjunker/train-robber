// Placeholder sounds behind an AudioBus that maps sound ids to short synthesized tones (design
// doc: Minimum feedback). Real sound files replace the synth later by changing only this file.
// Browsers start audio suspended until a key or click, so the bus resumes on the first one.

export type SoundId = 'tick' | 'tickFast' | 'heat' | 'alarm' | 'expired' | 'whistle' | 'hoof' | 'trainWhistle' | 'gunshot' | 'reload';

interface Tone { type: OscillatorType; from: number; to: number; sec: number; gain: number; repeat?: number }

/** Each sound as one or more tones: a frequency sweep with a quick decay. */
const TONES: Record<Exclude<SoundId, 'trainWhistle' | 'gunshot'>, Tone> = {
  tick: { type: 'square', from: 1100, to: 1100, sec: 0.03, gain: 0.05 },
  tickFast: { type: 'square', from: 1600, to: 1600, sec: 0.03, gain: 0.07 },
  heat: { type: 'triangle', from: 520, to: 780, sec: 0.12, gain: 0.12 },
  // The alarm sting: a rising two-step siren.
  alarm: { type: 'sawtooth', from: 600, to: 1100, sec: 0.22, gain: 0.12, repeat: 3 },
  expired: { type: 'sawtooth', from: 440, to: 110, sec: 0.9, gain: 0.15 },
  // The whistle for the horse: two rising notes.
  whistle: { type: 'sine', from: 1400, to: 2300, sec: 0.18, gain: 0.12, repeat: 2 },
  // One hoofbeat, a low thud; the client plays them in a gallop rhythm while the horse is close.
  hoof: { type: 'triangle', from: 140, to: 70, sec: 0.06, gain: 0.12 },
  // The combat test: the cylinder clicking shut after a reload.
  reload: { type: 'square', from: 2400, to: 1800, sec: 0.025, gain: 0.08, repeat: 2 },
};

/** A gunshot (combat test): a burst of noise through a falling lowpass, with a low thump under it. */
function gunshot(ctx: AudioContext, volume: number, out: AudioNode): void {
  const t = ctx.currentTime, sec = 0.35;
  const src = ctx.createBufferSource();
  src.buffer = whiteNoise(ctx, sec);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(5000, t);
  lp.frequency.exponentialRampToValueAtTime(300, t + sec);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(Math.max(0.0002, 0.35 * volume), t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  src.connect(lp).connect(amp).connect(out);
  src.start(t);
  src.stop(t + sec + 0.02);
  const thump = ctx.createOscillator(), tAmp = ctx.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(120, t);
  thump.frequency.exponentialRampToValueAtTime(40, t + 0.15);
  tAmp.gain.setValueAtTime(Math.max(0.0002, 0.3 * volume), t);
  tAmp.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  thump.connect(tAmp).connect(out);
  thump.start(t);
  thump.stop(t + 0.17);
}


/**
 * A distant steam chime whistle (`trainWhistle`): three pipes sounding a minor chord, each a soft
 * fundamental with a faint octave, scooping up into pitch as the steam builds, with a slow wobble
 * and a breath of steam hiss, then sagging as it is let go; all through a lowpass so it sounds far
 * off. Devlin (PR #91 playtest) found the first plain chord "a computer alarm".
 */
const STEAM = {
  baseHz: 311, chord: [1, 1.19, 1.5], sec: 1.3, attack: 0.18, release: 0.35, gain: 0.05,
  scoop: 0.93, sag: 0.96, wobbleHz: 5.5, wobble: 0.004, hissHz: 1800, hissGain: 0.18, lowpassHz: 2200,
};

/** The rumble's lowpass corner and its chuff: the rumble swells and fades this many times a second. */
const RUMBLE_CUTOFF_HZ = 160, RUMBLE_CHUFF_HZ = 3.2, RUMBLE_CHUFF_DEPTH = 0.35;
/** How fast the rumble follows a new level, in seconds (time constant), so it never steps. */
const RUMBLE_SMOOTH_SEC = 0.25;
/** The rumble's gain at level 1: low noise reads quieter than the tones, so it sits higher. */
const RUMBLE_GAIN = 0.5;
/** The rumble fades out when no frame has set it for this long. */
const RUMBLE_STALE_MS = 250;

export interface AudioBus {
  /** `volume` scales the sound's gain: 1 is its normal level, 0 silent. */
  play(id: SoundId, volume?: number, pan?: number): void;
  /**
   * The approaching-train rumble, a steady loop: `level` 0 (silent) to 1 times its normal loudness,
   * `pan` -1 (left) to 1 (right). Call every frame; it eases to the new level.
   */
  rumble(level: number, pan?: number): void;
  muted: boolean;
}

/** A bus that plays nothing, for pages without Web Audio. */
export const silentBus = (): AudioBus => ({ play() {}, rumble() {}, muted: true });

/** The destination, through a stereo panner when `pan` is not centre. */
function output(ctx: AudioContext, pan: number): AudioNode {
  if (!pan || typeof ctx.createStereoPanner !== 'function') return ctx.destination;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(ctx.destination);
  return p;
}

/** Plays STEAM into `out`. */
function steamWhistle(ctx: AudioContext, volume: number, out: AudioNode): void {
  const w = STEAM, t0 = ctx.currentTime, end = t0 + w.sec, rel = end - w.release;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = w.lowpassHz;
  const amp = ctx.createGain();
  const peak = Math.max(0.0002, w.gain * volume);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(peak, t0 + w.attack);
  amp.gain.setValueAtTime(peak, rel);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  amp.connect(lp).connect(out);
  // The wobble: one slow oscillator bending every pipe's pitch a little.
  const wob = ctx.createOscillator();
  wob.frequency.value = w.wobbleHz;
  wob.start(t0);
  wob.stop(end + 0.05);
  for (const k of w.chord) {
    for (const [mult, g] of [[1, 1], [2, 0.18]] as const) {
      const f = w.baseHz * k * mult;
      const osc = ctx.createOscillator(), og = ctx.createGain(), wg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * w.scoop, t0);
      osc.frequency.exponentialRampToValueAtTime(f, t0 + w.attack * 1.5);
      osc.frequency.setValueAtTime(f, rel);
      osc.frequency.exponentialRampToValueAtTime(f * w.sag, end);
      wg.gain.value = f * w.wobble;
      wob.connect(wg).connect(osc.frequency);
      og.gain.value = g;
      osc.connect(og).connect(amp);
      osc.start(t0);
      osc.stop(end + 0.05);
    }
  }
  // Steam hiss: noise through a band around hissHz, under the pipes.
  const hiss = ctx.createBufferSource();
  hiss.buffer = whiteNoise(ctx, w.sec + 0.1);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = w.hissHz;
  bp.Q.value = 1.2;
  const hg = ctx.createGain();
  hg.gain.value = w.hissGain;
  hiss.connect(bp).connect(hg).connect(amp);
  hiss.start(t0);
  hiss.stop(end + 0.05);
}

function whiteNoise(ctx: AudioContext, sec: number): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * sec), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/** Two seconds of brown noise (random walk), the rumble's source. */
function brownNoise(ctx: AudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  return buf;
}

export function createAudioBus(target: Pick<Window, 'addEventListener'> = window, muted = false): AudioBus {
  const Ctx = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Ctx) return silentBus();
  let ctx: AudioContext | null = null;
  const wake = () => {
    ctx ??= new Ctx();
    if (ctx.state === 'suspended') void ctx.resume();
  };
  target.addEventListener('keydown', wake);
  target.addEventListener('pointerdown', wake);
  // A hidden tab stops drawing frames, so nothing would turn the rumble loop down: suspend all
  // sound while hidden and resume when the tab is back (Devlin, PR #91).
  const doc = (globalThis as { document?: Document }).document;
  doc?.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (doc.hidden) void ctx.suspend();
    else void ctx.resume();
  });
  // The rumble's nodes, made on its first use: noise -> lowpass -> chuff gain -> level gain -> pan.
  let rumble: { level: GainNode; pan: StereoPannerNode | null; target: number } | null = null;
  const rumbleNodes = (c: AudioContext) => {
    if (rumble) return rumble;
    const src = c.createBufferSource();
    src.buffer = brownNoise(c);
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = RUMBLE_CUTOFF_HZ;
    const chuff = c.createGain();
    chuff.gain.value = 1 - RUMBLE_CHUFF_DEPTH;
    const lfo = c.createOscillator(), lfoAmt = c.createGain();
    lfo.frequency.value = RUMBLE_CHUFF_HZ;
    lfoAmt.gain.value = RUMBLE_CHUFF_DEPTH;
    lfo.connect(lfoAmt).connect(chuff.gain);
    const level = c.createGain();
    level.gain.value = 0;
    const pan = typeof c.createStereoPanner === 'function' ? c.createStereoPanner() : null;
    src.connect(lp).connect(chuff).connect(level);
    if (pan) level.connect(pan).connect(c.destination); else level.connect(c.destination);
    src.start();
    lfo.start();
    rumble = { level, pan, target: 0 };
    return rumble;
  };
  // Watchdog: the rumble is set every frame, so when frames stop for any reason (the game loop
  // paused or stopped) it fades out instead of droning on.
  let rumbleAt = 0;
  setInterval(() => {
    if (rumble && ctx && rumble.target > 0 && performance.now() - rumbleAt > RUMBLE_STALE_MS) {
      rumble.level.gain.setTargetAtTime(0, ctx.currentTime, RUMBLE_SMOOTH_SEC / 2);
      rumble.target = 0;
    }
  }, RUMBLE_STALE_MS);
  const bus: AudioBus = {
    muted,
    rumble(level, pan = 0) {
      rumbleAt = performance.now();
      if (!ctx || ctx.state !== 'running') return;
      const want = bus.muted ? 0 : Math.max(0, level) * RUMBLE_GAIN;
      if (!rumble && want <= 0) return;
      const r = rumbleNodes(ctx);
      if (Math.abs(want - r.target) > 0.002) {
        r.level.gain.setTargetAtTime(want, ctx.currentTime, RUMBLE_SMOOTH_SEC);
        r.target = want;
      }
      r.pan?.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, RUMBLE_SMOOTH_SEC);
    },
    play(id, volume = 1, pan = 0) {
      if (bus.muted || volume <= 0 || !ctx || ctx.state !== 'running') return;
      if (id === 'trainWhistle') { steamWhistle(ctx, volume, output(ctx, pan)); return; }
      if (id === 'gunshot') { gunshot(ctx, volume, output(ctx, pan)); return; }
      const t = TONES[id];
      for (let i = 0; i < (t.repeat ?? 1); i++) {
        const start = ctx.currentTime + i * t.sec;
        const osc = ctx.createOscillator(), amp = ctx.createGain();
        osc.type = t.type;
        osc.frequency.setValueAtTime(t.from, start);
        osc.frequency.linearRampToValueAtTime(t.to, start + t.sec);
        amp.gain.setValueAtTime(Math.max(0.0002, t.gain * volume), start);
        amp.gain.exponentialRampToValueAtTime(0.0001, start + t.sec);
        osc.connect(amp).connect(output(ctx, pan));
        osc.start(start);
        osc.stop(start + t.sec + 0.02);
      }
    },
  };
  return bus;
}
