import { describe, expect, it } from 'vitest';
import { runsSteeringTest } from '../src/steeringChoice';

describe('livery steering test: when it runs', () => {
  it('runs on a first visit only, never over a steering in the URL; ?steeringTest= forces it', () => {
    expect(runsSteeringTest('', true, null)).toBe(true);
    expect(runsSteeringTest('', true, 'camera')).toBe(false);
    expect(runsSteeringTest('', false, null)).toBe(false);
    expect(runsSteeringTest('?v=steering:snap', true, null)).toBe(false);
    expect(runsSteeringTest('?steeringTest=on', true, 'heading')).toBe(true);
    expect(runsSteeringTest('?steeringTest=on', false, null)).toBe(true);
    expect(runsSteeringTest('?steeringTest=off', true, null)).toBe(false);
  });
});
