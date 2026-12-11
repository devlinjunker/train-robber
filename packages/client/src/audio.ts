// Placeholder sounds behind an AudioBus that maps sound ids to short synthesized tones (design
// doc: Minimum feedback). Real sound files replace the synth later by changing only this file.
// Browsers start audio suspended until a key or click, so the bus resumes on the first one.

export type SoundId = 'tick' | 'tickFast' | 'heat' | 'alarm' | 'expired' | 'whistle' | 'hoof' | 'trainWhistle';

interface Tone {
  type: OscillatorType; from: number; to: number; sec: number; gain: number; repeat?: number;
  /** Extra notes sounded together with the first, as multiples of its frequency (a chord). */
  chord?: number[];
  /** Seconds to swell in, for a sound that should not start with a click (default instant). */
  attack?: number;
}

/** Each sound as one or more tones: a frequency sweep with a quick decay. */
const TONES: Record<SoundId, Tone> = {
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
  // A distant steam whistle for a train about to come into view: a low, sagging chord, far below
  // the horse whistle so the two never read alike.
  trainWhistle: { type: 'triangle', from: 392, to: 370, sec: 1.1, gain: 0.07, chord: [1.26, 1.5], attack: 0.12 },
};

/** The rumble's lowpass corner and its chuff: the rumble swells and fades this many times a second. */
const RUMBLE_CUTOFF_HZ = 160, RUMBLE_CHUFF_HZ = 3.2, RUMBLE_CHUFF_DEPTH = 0.35;
/** How fast the rumble follows a new level, in seconds (time constant), so it never steps. */
const RUMBLE_SMOOTH_SEC = 0.25;
/** The rumble's gain at level 1: low noise reads quieter than the tones, so it sits higher. */
const RUMBLE_GAIN = 0.5;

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
  const bus: AudioBus = {
    muted,
    rumble(level, pan = 0) {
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
      const t = TONES[id];
      for (let i = 0; i < (t.repeat ?? 1); i++) {
        const start = ctx.currentTime + i * t.sec;
        const amp = ctx.createGain();
        const peak = Math.max(0.0002, t.gain * volume);
        if (t.attack) {
          amp.gain.setValueAtTime(0.0001, start);
          amp.gain.exponentialRampToValueAtTime(peak, start + t.attack);
        } else amp.gain.setValueAtTime(peak, start);
        amp.gain.exponentialRampToValueAtTime(0.0001, start + t.sec);
        if (pan && typeof ctx.createStereoPanner === 'function') {
          const p = ctx.createStereoPanner();
          p.pan.value = Math.max(-1, Math.min(1, pan));
          amp.connect(p).connect(ctx.destination);
        } else amp.connect(ctx.destination);
        for (const k of [1, ...(t.chord ?? [])]) {
          const osc = ctx.createOscillator();
          osc.type = t.type;
          osc.frequency.setValueAtTime(t.from * k, start);
          osc.frequency.linearRampToValueAtTime(t.to * k, start + t.sec);
          osc.connect(amp);
          osc.start(start);
          osc.stop(start + t.sec + 0.02);
        }
      }
    },
  };
  return bus;
}
