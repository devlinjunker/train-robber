import { describe, expect, it } from 'vitest';
import { classifySteering, setUpSteeringTest } from '../src/steeringTest';
import { screenDirToWorld } from '../src/projection';

const down = screenDirToWorld(0, 1);
const held = (...k: string[]) => new Set(k);

describe('livery steering test', () => {
  it('puts the trough straight down the screen from a horse facing up it, and S/↓ means camera', () => {
    // World -y is up-right on screen: facing up the screen.
    const t = setUpSteeringTest({ x: 10, y: 10, hx: 0, hy: -1 }, down, 5);
    expect(t.troughKey).toBe('down');
    expect(t.trough.x).toBeCloseTo(10 + down[0] * 5, 9);
    expect(t.trough.y).toBeCloseTo(10 + down[1] * 5, 9);
    expect(classifySteering(held('KeyS'), t)).toBe('camera');
    expect(classifySteering(held('ArrowDown'), t)).toBe('camera');
    expect(classifySteering(held('KeyS', 'KeyA'), t)).toBe('camera');
  });

  it('A or D to swing the horse round means heading; W and the side arrows wait', () => {
    const t = setUpSteeringTest({ x: 0, y: 0, hx: 0, hy: -1 }, down, 5);
    expect(classifySteering(held('KeyA'), t)).toBe('heading');
    expect(classifySteering(held('KeyD'), t)).toBe('heading');
    expect(classifySteering(held('KeyW'), t)).toBeNull();
    expect(classifySteering(held('ArrowLeft', 'ArrowRight'), t)).toBeNull();
    expect(classifySteering(held(), t)).toBeNull();
  });

  it('a horse facing down the screen gets the trough above it, answered by W/↑', () => {
    const t = setUpSteeringTest({ x: 0, y: 0, hx: 1, hy: 0 }, down, 5);
    expect(t.troughKey).toBe('up');
    expect(t.trough.x).toBeLessThan(0);
    expect(classifySteering(held('ArrowUp'), t)).toBe('camera');
    expect(classifySteering(held('KeyS'), t)).toBeNull();
  });
});

describe('livery layout', () => {
  const down: [number, number] = [Math.SQRT1_2, Math.SQRT1_2];
  const t = setUpSteeringTest({ x: 50, y: 50, hx: 0, hy: -1 }, down, 5);
  const lv = t.livery;
  const inside = (p: { x: number; y: number }, pad = 0) => Math.abs(p.x - lv.centre.x) < lv.half - pad && Math.abs(p.y - lv.centre.y) < lv.half - pad;

  it('fences in both the horse and the trough with room to spare', () => {
    expect(inside({ x: 50, y: 50 }, 2)).toBe(true);
    expect(inside(t.trough, 2)).toBe(true);
    expect(lv.trough).toEqual(t.trough);
  });

  it('leaves a gate in the +x side and no rail across it', () => {
    const gx = lv.centre.x + lv.half;
    const onGate = (y: number) => Math.abs(y - lv.centre.y) < 1.4;
    expect(lv.posts.some((p) => Math.abs(p.x - gx) < 1e-9 && onGate(p.y))).toBe(false);
    for (const r of lv.rails) {
      if (Math.abs(r.x0 - gx) > 1e-9 || Math.abs(r.x1 - gx) > 1e-9) continue;
      const lo = Math.min(r.y0, r.y1), hi = Math.max(r.y0, r.y1);
      expect(lo >= lv.centre.y + 1.4 || hi <= lv.centre.y - 1.4).toBe(true);
    }
  });

  it('puts the stable behind the corral, outside the fence, and the hand by the trough facing the horse', () => {
    const stable = lv.buildings.find((b) => b.kind === 'stable')!;
    expect(stable.y + stable.halfWidth).toBeLessThan(lv.centre.y - lv.half);
    expect(Math.hypot(lv.hand.x - t.trough.x, lv.hand.y - t.trough.y)).toBeLessThan(2);
    expect(lv.hand.fx * (50 - lv.hand.x) + lv.hand.fy * (50 - lv.hand.y)).toBeGreaterThan(0);
  });

  it('closes the fence: every rail is short and the rails add up to the perimeter less the gate', () => {
    const total = lv.rails.reduce((s, r) => s + Math.hypot(r.x1 - r.x0, r.y1 - r.y0), 0);
    expect(total).toBeCloseTo(8 * lv.half - 3, 6);
    for (const r of lv.rails) expect(Math.hypot(r.x1 - r.x0, r.y1 - r.y0)).toBeLessThanOrEqual(2.01);
  });
});

describe('livery layout in the map yard', () => {
  it('uses the yard as given and puts the gate in the side it names', () => {
    const yard = { x: 100, y: 60, half: 10, gate: 'x-' as const };
    const t = setUpSteeringTest({ x: 97.5, y: 57.5, hx: 0, hy: -1 }, [Math.SQRT1_2, Math.SQRT1_2], 7, yard);
    expect(t.livery.centre).toEqual({ x: 100, y: 60 });
    expect(t.livery.half).toBe(10);
    // No post in the middle of the -x side, and posts in the middle of the +x side.
    const at = (x: number) => t.livery.posts.filter((p) => Math.abs(p.x - x) < 1e-9 && Math.abs(p.y - 60) < 1.4);
    expect(at(90)).toHaveLength(0);
    expect(at(110).length).toBeGreaterThan(0);
  });
});
