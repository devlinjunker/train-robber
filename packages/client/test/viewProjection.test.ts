// One projection per view (projection.ts ViewProjection): what input and the cues read to go
// between the screen and the world.
import { describe, expect, it } from 'vitest';
import { isoProjection, keyDirToWorld, screenToWorld, topdownProjection, TOPDOWN_PX, viewProjection, worldToScreen, type Camera } from '../src/projection';

const cam: Camera = { x: 120.5, y: 47.25, zoom: 0.7, width: 1280, height: 800 };
const points = [[120.5, 47.25], [0, 0], [130, 40], [99.75, 61.5]] as const;

describe('view projections', () => {
  for (const mode of ['iso', 'topdown'] as const) {
    it(`${mode}: screen to world undoes world to screen on the ground`, () => {
      const v = viewProjection(mode, cam);
      expect(v.mode).toBe(mode);
      for (const [x, y] of points) {
        const s = v.worldToScreen(x, y, 0), w = v.screenToWorld(s.x, s.y);
        expect(w.x).toBeCloseTo(x, 9);
        expect(w.y).toBeCloseTo(y, 9);
      }
      // The camera's point is the screen centre.
      const c = v.worldToScreen(cam.x, cam.y, 0);
      expect([c.x, c.y]).toEqual([cam.width / 2, cam.height / 2]);
    });

    it(`${mode}: key directions are unit world directions, zero for no key`, () => {
      const v = viewProjection(mode, cam);
      expect(v.keyDirToWorld(0, 0)).toEqual([0, 0]);
      for (const [dx, dy] of [[1, 0], [0, -1], [1, 1], [-1, 1]] as const) expect(Math.hypot(...v.keyDirToWorld(dx, dy))).toBeCloseTo(1, 12);
    });
  }

  it('iso is the iso projection the client always used', () => {
    const v = isoProjection(cam);
    for (const [x, y] of points) {
      expect(v.worldToScreen(x, y, 1.5)).toEqual(worldToScreen(x, y, 1.5, cam));
      expect(v.screenToWorld(x * 3, y * 5)).toEqual(screenToWorld(x * 3, y * 5, cam));
    }
    expect(v.keyDirToWorld(1, 1)).toEqual(keyDirToWorld(1, 1));
  });

  it('top-down is the formula the client used inline: 24 px a tile at zoom 1, height ignored, keys along the world axes', () => {
    const v = topdownProjection(cam);
    expect(TOPDOWN_PX).toBe(24);
    for (const [x, y] of points) {
      expect(v.worldToScreen(x, y, 3)).toEqual({ x: (x - cam.x) * TOPDOWN_PX * cam.zoom + cam.width / 2, y: (y - cam.y) * TOPDOWN_PX * cam.zoom + cam.height / 2 });
      expect(v.screenToWorld(x, y)).toEqual({ x: (x - cam.width / 2) / (TOPDOWN_PX * cam.zoom) + cam.x, y: (y - cam.height / 2) / (TOPDOWN_PX * cam.zoom) + cam.y });
    }
    expect(v.keyDirToWorld(1, 0)).toEqual([1, 0]);
    expect(v.keyDirToWorld(0, -1)).toEqual([0, -1]);
  });
});
