// The livery yard a new save starts in (Devlin, 2026-12-20: a larger yard, and spawn near a town): the
// line generator clears a corral beside the town nearest its spawn and starts the player in it.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { resolveMapGen } from '@train-robber/config';
import { generateLine, LIVERY_STABLE_DEPTH } from '@train-robber/mapgen';
import { createSim, Terrain, terrainAt, trackAt } from '@train-robber/sim';
import { CONTENT_DIR, loadConfig, readJson } from '../src/content';

const settings = resolveMapGen(readJson(join(CONTENT_DIR, 'base/map-gen.json')));
const config = loadConfig({ preset: 'alpha-default' });

describe('livery yard on the open line', () => {
  for (const [seed, direction] of [['livery-0', 'east'], ['livery-1', 'east'], ['livery-2', 'west'], ['livery-3', 'east']] as const) {
    it(`${seed} (${direction}): the player starts in a cleared yard by a town, away from the track`, () => {
      const { map } = generateLine(seed, { ...settings, line: { ...settings.line, direction } });
      const yard = map.livery!;
      expect(yard).toBeDefined();
      const sim = createSim({ map, config, seed, playerIds: [1] });
      const h = sim.state.world.horses[0]!;
      expect(Math.abs(h.x - yard.x)).toBeLessThan(yard.half);
      expect(Math.abs(h.y - yard.y)).toBeLessThan(yard.half);
      // Every tile of the corral and the stable's ground behind it is open, flat ground.
      for (let y = Math.floor(yard.y - yard.half - LIVERY_STABLE_DEPTH); y <= yard.y + yard.half; y++) {
        for (let x = Math.floor(yard.x - yard.half); x <= yard.x + yard.half; x++) expect(terrainAt(sim.map, x + 0.5, y + 0.5)).toBe(Terrain.Open);
      }
      const town = map.towns!.find((t) => t.id === yard.town)!;
      expect(Math.hypot(town.x - yard.x, town.y - yard.y)).toBeLessThan(town.radiusTiles + 240);
      const route = sim.map.routes.get(town.route)!;
      for (let d = 0; d < route.length; d += 2) {
        const p = trackAt(route, d);
        expect(Math.max(Math.abs(p.x - yard.x), Math.abs(p.y - yard.y))).toBeGreaterThan(yard.half + 3);
      }
    });
  }

  it('without towns.livery the spawn stays beside the track', () => {
    const towns = { ...settings.line.towns };
    delete towns.livery;
    const { map } = generateLine('livery-0', { ...settings, line: { ...settings.line, towns } });
    expect(map.livery).toBeUndefined();
  });
});
