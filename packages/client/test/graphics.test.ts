import { describe, expect, it } from 'vitest';
import { AutoResolution, frameCap, graphicsLevel, nextGraphicsLevel, urlRenderScale } from '../src/graphics';
import { actionFor } from '../src/input';

/** Feed `n` frames of `ms` each; the resolutions it changed to, in order. */
function feed(a: AutoResolution, n: number, ms: number | ((i: number) => number)): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = a.frame(typeof ms === 'number' ? ms : ms(i));
    if (r !== null) out.push(r);
  }
  return out;
}

describe('graphics level', () => {
  it('reads ?graphics=, falls back to auto, and cycles through the four', () => {
    expect(graphicsLevel('?graphics=low')).toBe('low');
    expect(graphicsLevel('?graphics=nope')).toBe('auto');
    expect(graphicsLevel('')).toBe('auto');
    expect(['auto', 'high', 'medium', 'low'].map((l) => nextGraphicsLevel(l as never))).toEqual(['high', 'medium', 'low', 'auto']);
  });

  it('?renderScale= fixes a resolution between 0.1 and 2', () => {
    expect(urlRenderScale('?renderScale=0.5')).toBe(0.5);
    expect(urlRenderScale('?renderScale=9')).toBe(2);
    expect(urlRenderScale('')).toBeNull();
  });
});

describe('frame cap', () => {
  it('is its own setting: off by default, ?farFps= for one visit, Shift+G toggles it', () => {
    expect(frameCap('')).toBe(0);
    expect(frameCap('?farFps=30')).toBe(30);
    expect(frameCap('?farFps=0')).toBe(0);
    expect(actionFor('KeyG', true)).toBe('toggleFrameCap');
    expect(actionFor('KeyG', false)).toBe('cycleGraphics');
  });
});

describe('AutoResolution', () => {
  const frame60 = 1000 / 60;

  it('stays at full resolution while frames are on time', () => {
    expect(feed(new AutoResolution(), 600, frame60)).toEqual([]);
  });

  it('steps down while 1 frame in 10 is late, no lower than half', () => {
    const a = new AutoResolution();
    // Every fifth frame takes two periods.
    const steps = feed(a, 3000, (i) => (i % 5 === 0 ? 2 * frame60 : frame60));
    expect(steps.slice(0, 4)).toEqual([0.875, 0.75, 0.625, 0.5]);
    expect(Math.min(...steps)).toBe(0.5);
    expect(a.resolution).toBe(0.5);
  });

  it('does not read a screen capped at 30 Hz as slow', () => {
    expect(feed(new AutoResolution(), 600, 1000 / 30)).toEqual([]);
  });

  it('steps back up after frames have been on time for a while', () => {
    const a = new AutoResolution(0.5);
    const steps = feed(a, 60 * 30, frame60);
    expect(steps[0]).toBe(0.625);
    expect(a.resolution).toBe(1);
  });

  it('still steps up with an odd late frame (Devlin: stuck at 0.5 with no slow frames)', () => {
    const a = new AutoResolution(0.5);
    feed(a, 60 * 20, (i) => (i % 40 === 0 ? 2 * frame60 : frame60));
    expect(a.resolution).toBe(1);
  });

  it('rises again soon once the slow spell is over', () => {
    const a = new AutoResolution(0.875);
    // Late at full resolution for a minute (rises keep being taken back), then on time everywhere.
    for (let i = 0; i < 60 * 60; i++) a.frame(a.resolution > 0.9 && i % 4 === 0 ? 2 * frame60 : frame60);
    feed(a, 60 * 25, (i) => (i % 4 === 0 ? 2 * frame60 : frame60)); // held low and slow
    const low = a.resolution;
    feed(a, 60 * 25, frame60);
    expect(low).toBeLessThan(1);
    expect(a.resolution).toBe(1);
  });

  it('waits longer before rising again when a rise had to be taken back', () => {
    const a = new AutoResolution(0.875);
    // On time at 0.875, late at 1: it rises, drops back, and the next rise comes later.
    const times: number[] = [];
    let t = 0;
    for (let i = 0; i < 60 * 60; i++) {
      const ms = a.resolution > 0.9 && i % 4 === 0 ? 2 * frame60 : frame60;
      t += ms;
      const r = a.frame(ms);
      if (r !== null && r > 0.9) times.push(t);
    }
    expect(times.length).toBeGreaterThanOrEqual(2);
    expect(times[1]! - times[0]!).toBeGreaterThan(times[0]! + 2000);
  });

  it('holds full resolution at a steady 30 under the frame cap once reset', () => {
    const a = new AutoResolution();
    feed(a, 120, 1000 / 60);
    a.reset();
    expect(feed(a, 600, 1000 / 30)).toEqual([]);
  });

  it('ignores pauses over a second, such as a hidden tab', () => {
    const a = new AutoResolution();
    feed(a, 120, frame60);
    expect(a.frame(7000)).toBeNull();
    expect(feed(a, 120, frame60)).toEqual([]);
  });
});
