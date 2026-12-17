import { describe, expect, it } from 'vitest';
import { Space, spaceAt, toTrain, trainGrid } from '@train-robber/sim';
import { OUTSIDE, testConfig } from '@train-robber/sim/test/fixtures';
import { nearbyPlatformGuardIds, platformGuardIds, type GuardView } from '../src/guards';
import type { GuardPose } from '../src/interp';

const view = (id: number, x: number, y: number): GuardView => ({
  id, car: 0, x, y, fx: 1, fy: 0, state: 'unaware', heard: false, searching: false,
  roof: false, climb: null, remembers: false,
});

describe('platform guard visibility', () => {
  it('classifies guards on inter-car platforms and coupling, but not train-end platforms, inside, or on the roof', () => {
    const config = testConfig({}, 'platform-visibility', { outside: OUTSIDE });
    const grid = trainGrid(config, ['mail-a', 'mail-b']);
    const rearPlatformX = grid.carCols[0]! + 0.5;
    const couplingX = grid.carCols[0]! + 1.5;
    const trainEndPlatformX = -0.5;
    expect(spaceAt(grid, toTrain(grid, 0, rearPlatformX), 2)).toBe(Space.Platform);
    expect(spaceAt(grid, toTrain(grid, 0, couplingX), 2)).toBe(Space.Coupling);
    expect(spaceAt(grid, toTrain(grid, 0, trainEndPlatformX), 2)).toBe(Space.Platform);

    const pose = (id: number, x: number, roof = false): GuardPose => ({
      id, car: 0, x, y: 2, fx: 1, fy: 0, state: 'unaware', roof, climb: null, remembers: false,
    });
    expect(platformGuardIds(grid, [
      pose(1, rearPlatformX),
      pose(2, couplingX),
      pose(3, 5),
      pose(4, rearPlatformX, true),
      pose(5, trainEndPlatformX),
    ])).toEqual(new Set([1, 2]));
  });

  it('shows only platform guards within range of the viewer', () => {
    const platformIds = new Set([1, 2]);
    const guards = [view(1, 1, 1), view(2, 3, 0), view(3, 0.5, 0)];
    expect(nearbyPlatformGuardIds(platformIds, guards, { x: 0, y: 0 }, 2)).toEqual(new Set([1]));
    expect(nearbyPlatformGuardIds(platformIds, guards, null, 2)).toEqual(new Set());
  });
});
