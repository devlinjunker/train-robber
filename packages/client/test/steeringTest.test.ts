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
