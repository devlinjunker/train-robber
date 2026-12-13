import { describe, expect, it } from 'vitest';
import { ApproachTracker, tilesOutside, type ApproachConfig } from '../src/approach';

const cfg: ApproachConfig = { sound: true, volume: 1, rumbleVolume: 1, whistleVolume: 1, triggerTiles: 40, whistle: true, whistleTiles: [18], edgeGlow: { enabled: true, startTiles: 40, far: { scale: 0.6, opacity: 0.45, pulseHz: 1.6 }, near: { scale: 1, opacity: 1, pulseHz: 1.6 } }, holdSec: 1.5, onScreenVolume: 0 };
const W = 1000, H = 600, PX = 10;
/** A one-point train `tiles` beyond the right edge, halfway down. */
const right = (id: string, tiles: number) => ({ id, points: [{ x: W + tiles * PX, y: H / 2 }] });

describe('tilesOutside', () => {
  it('is 0 on screen and the distance to the screen rectangle off it', () => {
    expect(tilesOutside({ x: 500, y: 300 }, W, H, PX)).toBe(0);
    expect(tilesOutside({ x: -50, y: 300 }, W, H, PX)).toBe(5);
    expect(tilesOutside({ x: W + 30, y: H + 40 }, W, H, PX)).toBe(5);
  });
});

describe('ApproachTracker', () => {
  it('rumbles louder as a train closes on the edge, whistles once, and glows on that edge', () => {
    const tr = new ApproachTracker(cfg);
    expect(tr.update([right('a', 60)], W, H, PX, 0).rumble.level).toBe(0);
    // Still beyond the trigger distance.
    expect(tr.update([right('a', 45)], W, H, PX, 0.1).rumble.level).toBe(0);
    const far = tr.update([right('a', 30)], W, H, PX, 0.2);
    expect(far.rumble.level).toBeCloseTo(0.25);
    expect(far.rumble.pan).toBeGreaterThan(0);
    expect(far.whistles).toEqual([]);
    expect(far.cues).toEqual([{ id: 'a', x: W, y: H / 2, strength: 0.25 }]);
    const near = tr.update([right('a', 10)], W, H, PX, 0.3);
    expect(near.rumble.level).toBeCloseTo(0.75);
    expect(near.whistles.map((w) => w.id)).toEqual(['a']);
    // Only once per approach.
    expect(tr.update([right('a', 5)], W, H, PX, 0.4).whistles).toEqual([]);
  });

  it('fades out over holdSec after the train comes on screen, with no glow', () => {
    const tr = new ApproachTracker(cfg);
    tr.update([right('a', 10)], W, H, PX, 0);
    tr.update([right('a', 5)], W, H, PX, 0.1);
    const on = tr.update([right('a', -5)], W, H, PX, 1);
    expect(on.rumble.level).toBe(1);
    expect(on.cues).toEqual([]);
    expect(tr.update([right('a', -10)], W, H, PX, 1.75).rumble.level).toBeCloseTo(0.5);
    expect(tr.update([right('a', -15)], W, H, PX, 3).rumble.level).toBe(0);
  });

  it('stays quiet for a train moving away and for one first seen already close', () => {
    const tr = new ApproachTracker(cfg);
    tr.update([right('a', 10)], W, H, PX, 0);
    const away = tr.update([right('a', 12)], W, H, PX, 0.1);
    expect(away.rumble.level).toBe(0);
    expect(away.whistles).toEqual([]);
    // Turning back to close in: rumble, but no whistle since it was first seen inside whistleTiles.
    const back = tr.update([right('a', 11)], W, H, PX, 0.2);
    expect(back.rumble.level).toBeGreaterThan(0);
    expect(back.whistles).toEqual([]);
  });

  it('whistles again on a later approach once the train went well beyond triggerTiles', () => {
    const tr = new ApproachTracker(cfg);
    tr.update([right('a', 20)], W, H, PX, 0);
    expect(tr.update([right('a', 15)], W, H, PX, 0.1).whistles).toHaveLength(1);
    tr.update([right('a', 60)], W, H, PX, 0.2);
    tr.update([right('a', 30)], W, H, PX, 0.3);
    expect(tr.update([right('a', 15)], W, H, PX, 0.4).whistles).toHaveLength(1);
  });

  it('whistles at each whistleTiles distance once, even when a frame passes several', () => {
    const tr = new ApproachTracker({ ...cfg, whistleTiles: [40, 18] });
    tr.update([right('a', 50)], W, H, PX, 0);
    expect(tr.update([right('a', 39)], W, H, PX, 0.1).whistles).toHaveLength(1);
    expect(tr.update([right('a', 30)], W, H, PX, 0.2).whistles).toEqual([]);
    expect(tr.update([right('a', 17)], W, H, PX, 0.3).whistles).toHaveLength(1);
    expect(tr.update([right('a', 10)], W, H, PX, 0.4).whistles).toEqual([]);
    // A train that jumps past both in one frame whistles once.
    const fast = new ApproachTracker({ ...cfg, whistleTiles: [40, 18] });
    fast.update([right('b', 45)], W, H, PX, 0);
    expect(fast.update([right('b', 10)], W, H, PX, 0.1).whistles).toHaveLength(1);
  });

  it('whistles beyond triggerTiles (whistleTiles [250, 18]) and glows from its own startTiles', () => {
    const tr = new ApproachTracker({ ...cfg, whistleTiles: [250, 18], edgeGlow: { ...cfg.edgeGlow, startTiles: 100 } });
    tr.update([right('a', 300)], W, H, PX, 0);
    const far = tr.update([right('a', 240)], W, H, PX, 0.1);
    expect(far.whistles).toHaveLength(1);
    expect(far.rumble.level).toBe(0);
    expect(far.cues).toEqual([]);
    const mid = tr.update([right('a', 80)], W, H, PX, 0.2);
    expect(mid.whistles).toEqual([]);
    expect(mid.rumble.level).toBe(0);
    expect(mid.cues[0]?.strength).toBeCloseTo(0.2);
    expect(tr.update([right('a', 17)], W, H, PX, 0.3).whistles).toHaveLength(1);
  });

  it('keeps a train on screen rumbling at onScreenVolume, easing down to it after it comes in', () => {
    const tr = new ApproachTracker({ ...cfg, onScreenVolume: 0.25 });
    tr.update([right('a', 10)], W, H, PX, 0);
    tr.update([right('a', 5)], W, H, PX, 0.1);
    expect(tr.update([right('a', -5)], W, H, PX, 1).rumble.level).toBe(1);
    expect(tr.update([right('a', -10)], W, H, PX, 1.75).rumble.level).toBeCloseTo(0.625);
    expect(tr.update([right('a', -15)], W, H, PX, 3).rumble.level).toBeCloseTo(0.25);
    // A train seen on screen from the start rumbles quietly too (after its first frame).
    const still = new ApproachTracker({ ...cfg, onScreenVolume: 0.25, volume: 0.9 });
    still.update([right('b', -20)], W, H, PX, 0);
    expect(still.update([right('b', -20)], W, H, PX, 0.1).rumble.level).toBeCloseTo(0.225);
  });

  it('follows the config: no sound, no glow, volume', () => {
    const quiet = new ApproachTracker({ ...cfg, sound: false });
    quiet.update([right('a', 20)], W, H, PX, 0);
    const q = quiet.update([right('a', 10)], W, H, PX, 0.1);
    expect(q.rumble.level).toBe(0);
    expect(q.whistles).toEqual([]);
    expect(q.cues).toHaveLength(1);
    const dark = new ApproachTracker({ ...cfg, edgeGlow: { ...cfg.edgeGlow, enabled: false }, volume: 0.5 });
    dark.update([right('a', 20)], W, H, PX, 0);
    const d = dark.update([right('a', 10)], W, H, PX, 0.1);
    expect(d.cues).toEqual([]);
    expect(d.rumble.level).toBeCloseTo(0.375);
  });

  it('scales the rumble by rumbleVolume and drops whistles at whistleVolume 0', () => {
    const tr = new ApproachTracker({ ...cfg, rumbleVolume: 0.5, whistleVolume: 0 });
    tr.update([right('a', 20)], W, H, PX, 0);
    const f = tr.update([right('a', 10)], W, H, PX, 0.1);
    expect(f.rumble.level).toBeCloseTo(0.375);
    expect(f.whistles).toEqual([]);
  });

  it('takes the loudest train and forgets trains that left', () => {
    const tr = new ApproachTracker(cfg);
    tr.update([right('a', 30), { id: 'b', points: [{ x: -300, y: 300 }] }], W, H, PX, 0);
    const f = tr.update([right('a', 28), { id: 'b', points: [{ x: -100, y: 300 }] }], W, H, PX, 0.1);
    expect(f.rumble.level).toBeCloseTo(0.75);
    expect(f.rumble.pan).toBeLessThan(0);
    expect(f.cues.map((c) => c.id).sort()).toEqual(['a', 'b']);
    tr.update([], W, H, PX, 0.2);
    // 'b' is new again: no direction on its first frame back.
    expect(tr.update([{ id: 'b', points: [{ x: -50, y: 300 }] }], W, H, PX, 0.3).rumble.level).toBe(0);
  });
});
