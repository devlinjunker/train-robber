import { describe, expect, it } from 'vitest';
import { ApproachTracker, tilesOutside, type ApproachConfig } from '../src/approach';

const cfg: ApproachConfig = { sound: true, volume: 1, triggerTiles: 40, whistle: true, whistleTiles: 18, edgeGlow: true, holdSec: 1.5 };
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

  it('whistles again on a later approach once the train went beyond triggerTiles', () => {
    const tr = new ApproachTracker(cfg);
    tr.update([right('a', 20)], W, H, PX, 0);
    expect(tr.update([right('a', 15)], W, H, PX, 0.1).whistles).toHaveLength(1);
    tr.update([right('a', 50)], W, H, PX, 0.2);
    tr.update([right('a', 30)], W, H, PX, 0.3);
    expect(tr.update([right('a', 15)], W, H, PX, 0.4).whistles).toHaveLength(1);
  });

  it('follows the config: no sound, no glow, volume', () => {
    const quiet = new ApproachTracker({ ...cfg, sound: false });
    quiet.update([right('a', 20)], W, H, PX, 0);
    const q = quiet.update([right('a', 10)], W, H, PX, 0.1);
    expect(q.rumble.level).toBe(0);
    expect(q.whistles).toEqual([]);
    expect(q.cues).toHaveLength(1);
    const dark = new ApproachTracker({ ...cfg, edgeGlow: false, volume: 0.5 });
    dark.update([right('a', 20)], W, H, PX, 0);
    const d = dark.update([right('a', 10)], W, H, PX, 0.1);
    expect(d.cues).toEqual([]);
    expect(d.rumble.level).toBeCloseTo(0.375);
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
