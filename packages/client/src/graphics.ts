// Graphics settings for slower machines (Devlin's PR #83 playtest: the far zoom runs slow on a
// laptop, and half resolution helps). One level, picked with G in game and remembered in this
// browser, or set for one visit with `?graphics=auto|high|medium|low`. The level only touches the
// ground and land (terrain, hills, rocks, mesas, trees, towns): trains, figures and text are always
// drawn at full resolution with smoothed edges, since they blurred and went jagged otherwise
// (Devlin). Far out, grass, scrub, bushes and flowers are drawn plainly instead of in full.
//
// - high: ground at full resolution, all detail in full at every zoom.
// - medium: ground at three-quarter resolution; plain small detail at the farthest zoom (0.35 and out).
// - low: ground at half resolution without edge smoothing; plain small detail from zoom 0.5 out.
// - auto (default): starts as high and lowers the ground's resolution, a step at a time down to
//   half, while frames run late; it raises it again once they have been on time for a while. Plain
//   small detail at the farthest zoom (0.35, the last Q step, and the wheel past it).
//
// `?renderScale=` fixes the ground's resolution instead, whatever the level.
//
// The frame cap is a separate setting (J, remembered; `?farFps=n` for one visit, 0 off): 30
// fps from zoom 0.7 out, even frames instead of jumping between 16 and 50 ms (Devlin, PR #83). Auto
// keeps working under it, aiming for a steady 30 instead of 60.

export type GraphicsLevel = 'auto' | 'high' | 'medium' | 'low';
export const GRAPHICS_LEVELS: readonly GraphicsLevel[] = ['auto', 'high', 'medium', 'low'];
export const GRAPHICS_STORAGE_KEY = 'train-robber-graphics';

export interface GraphicsPreset {
  /** The ground's pixels per screen pixel (the starting one, under auto). */
  resolution: number;
  /** Smoothed edges on the ground (multisampling), when it is drawn below full resolution. */
  antialias: boolean;
  /** Grass, scrub, bushes and flowers are drawn plainly at this zoom and below; 0 draws them in full always. */
  farDetailZoom: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsLevel, GraphicsPreset> = {
  auto: { resolution: 1, antialias: true, farDetailZoom: 0.35 },
  high: { resolution: 1, antialias: true, farDetailZoom: 0 },
  medium: { resolution: 0.75, antialias: true, farDetailZoom: 0.35 },
  low: { resolution: 0.5, antialias: false, farDetailZoom: 0.5 },
};

export const GRAPHICS_LABELS: Record<GraphicsLevel, string> = {
  auto: 'Auto (lowers ground resolution when slow)',
  high: 'High',
  medium: 'Medium (ground at 3/4 resolution)',
  low: 'Low (ground at half resolution, no smoothing)',
};

const isLevel = (v: unknown): v is GraphicsLevel => typeof v === 'string' && (GRAPHICS_LEVELS as readonly string[]).includes(v);

function stored(): string | null {
  try { return localStorage.getItem(GRAPHICS_STORAGE_KEY); } catch { return null; }
}

export const FRAME_CAP_STORAGE_KEY = 'train-robber-frame-cap';
/** The frame cap from zoom 0.7 out (J). */
export const FRAME_CAP_FPS = 30;
/** The frame cap for this visit, 0 for none: `?farFps=` first, then the setting picked last time (off by default). */
export function frameCap(search = typeof location === 'undefined' ? '' : location.search): number {
  // dev-only: options menu ?farFps= (frame cap).
  const url = new URLSearchParams(search).get('farFps');
  if (url !== null) return Math.max(0, Number(url) || 0);
  try { return localStorage.getItem(FRAME_CAP_STORAGE_KEY) === 'on' ? FRAME_CAP_FPS : 0; } catch { return 0; }
}
export function saveFrameCap(on: boolean): void {
  try { localStorage.setItem(FRAME_CAP_STORAGE_KEY, on ? 'on' : 'off'); } catch { /* private window */ }
}

/** The level for this visit: `?graphics=` first, then the one picked last time, then auto. */
export function graphicsLevel(search = typeof location === 'undefined' ? '' : location.search): GraphicsLevel {
  // dev-only: options menu ?graphics= (graphics level).
  const url = new URLSearchParams(search).get('graphics');
  if (isLevel(url)) return url;
  const s = stored();
  return isLevel(s) ? s : 'auto';
}

/** Remember a level for later visits (quietly does nothing where storage is blocked). */
export function saveGraphicsLevel(level: GraphicsLevel): void {
  try { localStorage.setItem(GRAPHICS_STORAGE_KEY, level); } catch { /* private window */ }
}

export function nextGraphicsLevel(level: GraphicsLevel): GraphicsLevel {
  return GRAPHICS_LEVELS[(GRAPHICS_LEVELS.indexOf(level) + 1) % GRAPHICS_LEVELS.length]!;
}

/** `?renderScale=`, when given: a fixed resolution that overrides the level's. */
export function urlRenderScale(search = typeof location === 'undefined' ? '' : location.search): number | null {
  // dev-only: options menu ?renderScale=.
  const v = Number(new URLSearchParams(search).get('renderScale'));
  return v > 0 ? Math.min(2, Math.max(0.1, v)) : null;
}

export const AUTO_RESOLUTION = { max: 1, min: 0.5, step: 0.125 } as const;

/**
 * Auto resolution: watches frame times and says when to draw fewer pixels, or more again.
 *
 * A frame is late when it took over 1.4 times the display's frame period (the shortest recent
 * frame, so a screen or battery capped at 30 Hz is not read as slow). Over the last second, when
 * at least 1 frame in 10 was late, the resolution drops a step (then waits a second and a half to
 * see the effect); after 2.5 seconds with no more than 1 late frame in 20 it rises a step. A rise
 * that has to be taken back within 10 seconds doubles the wait before the next one (up to 20 s),
 * so it does not see-saw; a rise that holds for 20 s halves it again. Pauses over a second (a hidden tab, a debugger) are not counted.
 */
export class AutoResolution {
  /** Seconds of on-time frames before trying a step up; doubles (to 20) when a rise is taken back and halves again after a rise that holds. */
  static readonly RAISE_AFTER_SEC = 2.5;
  private readonly recent: number[] = [];
  private readonly window = 60;
  private period = 1000 / 60;
  private quietSec = 0;
  private holdSec = 0;
  private raiseAfterSec = AutoResolution.RAISE_AFTER_SEC;
  private sinceRaiseSec = Infinity;
  constructor(public resolution: number = AUTO_RESOLUTION.max, private readonly range = AUTO_RESOLUTION) {}

  /** Feed one frame's length; returns the new resolution when it should change, else null. */
  frame(ms: number): number | null {
    if (!(ms > 0) || ms > 1000) return null;
    this.recent.push(ms);
    if (this.recent.length > this.window) this.recent.shift();
    // The display's period: the shortest of the recent frames, kept between 4 ms and 50 ms.
    this.period = Math.min(50, Math.max(4, Math.min(...this.recent)));
    const sec = ms / 1000;
    this.sinceRaiseSec += sec;
    if (this.holdSec > 0) { this.holdSec -= sec; return null; }
    if (this.recent.length < this.window) return null;
    const late = this.recent.filter((v) => v > this.period * 1.4).length / this.recent.length;
    if (late >= 0.1 && this.resolution > this.range.min) {
      if (this.sinceRaiseSec < 10) this.raiseAfterSec = Math.min(20, this.raiseAfterSec * 2);
      return this.change(Math.max(this.range.min, this.resolution - this.range.step), 1.5);
    }
    // A rise that held for 20 s earns back the shorter wait (Devlin: Auto sat at 0.5 with no slow frames).
    if (this.sinceRaiseSec > 20 && this.raiseAfterSec > AutoResolution.RAISE_AFTER_SEC) {
      this.raiseAfterSec = Math.max(AutoResolution.RAISE_AFTER_SEC, this.raiseAfterSec / 2);
      this.sinceRaiseSec = 10;
    }
    // On time enough to try higher: at most 1 frame in 20 late (a single hitch no longer restarts the wait).
    this.quietSec = late <= 0.05 ? this.quietSec + sec : 0;
    if (this.quietSec >= this.raiseAfterSec && this.resolution < this.range.max) {
      this.sinceRaiseSec = 0;
      return this.change(Math.min(this.range.max, this.resolution + this.range.step), 0.5);
    }
    return null;
  }

  /** Forget recent frames, e.g. when the frame cap switches on or off and the display period changes. */
  reset(): void {
    this.recent.length = 0;
    this.quietSec = 0;
  }

  private change(to: number, holdSec: number): number {
    this.resolution = to;
    this.holdSec = holdSec;
    this.quietSec = 0;
    this.recent.length = 0;
    return to;
  }
}
