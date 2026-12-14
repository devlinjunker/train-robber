import { describe, expect, it } from 'vitest';
import { carToWorld, Space, spaceAt, toTrain, trainGrid, type CarPose } from '@train-robber/sim';
import { OUTSIDE, testConfig } from '@train-robber/sim/test/fixtures';
import { cabooseRearPeek, nearbyPlatformGuardIds, platformGuardIds, type GuardView } from '../src/guards';
import type { GuardPose } from '../src/interp';

const view = (id: number, x: number, y: number): GuardView => ({
  id, car: 0, x, y, fx: 1, fy: 0, state: 'unaware', heard: false, searching: false,
  roof: false, climb: null, remembers: false,
});

describe('caboose rear peek', () => {
  it('only shows guards near the rear door when the rider is behind and nearby', () => {
    const base = testConfig();
    const config = testConfig({}, 'rear-peek', {
      outside: OUTSIDE,
      boarding: { ...base.values.boarding, doorPeek: { ...base.values.boarding.doorPeek, rangeTiles: 6, nearOpeningTiles: 2.5 } },
    });
    const templates = ['engine', 'blank-car'];
    const grid = trainGrid(config, templates);
    const car: CarPose = { trainId: 't', index: 1, template: 'blank-car', x: 0, y: 0, ux: 1, uy: 0, halfLength: 8, halfWidth: 3 };
    const guards = [{ id: 1, lx: toTrain(grid, 1, 14.5), y: 2.5 }, { id: 2, lx: toTrain(grid, 1, 8.5), y: 2.5 }];
    const peek = (x: number, y: number, caboose = 'blank-car') => cabooseRearPeek(config, templates, caboose, car, carToWorld(car, x, y), guards);
    expect(peek(16.5, 2.5)).toEqual([1]);
    expect(peek(10, -1)).toEqual([]);
    expect(peek(24, 2.5)).toEqual([]);
    expect(peek(16.5, 2.5, 'other')).toEqual([]);
  });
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
