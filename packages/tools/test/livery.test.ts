// The livery yard a new save starts in (Devlin, 2026-12-20: a larger yard, and spawn near a town): the
// line generator clears a corral beside the town nearest its spawn and starts the player in it.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { resolveMapGen } from '@train-robber/config';
import { generateLine, LIVERY_STABLE_DEPTH } from '@train-robber/mapgen';
import { createSim, isSolid, Terrain, terrainAt, trackAt, type Command } from '@train-robber/sim';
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
      const town = map.towns!.find((t) => t.id === yard.town)!;
      expect(Math.abs(h.x - yard.x)).toBeLessThan(yard.half);
      expect(Math.abs(h.y - yard.y)).toBeLessThan(yard.half);
      // Inside the fence is open ground; the fence is Terrain.Fence but for the gate; behind it, the stable's ground is open.
      const fx0 = Math.floor(yard.x - yard.half), fx1 = Math.floor(yard.x + yard.half), fy0 = Math.floor(yard.y - yard.half), fy1 = Math.floor(yard.y + yard.half);
      let gate = 0;
      for (let y = Math.floor(yard.y - yard.half - LIVERY_STABLE_DEPTH); y <= fy1; y++) {
        for (let x = fx0; x <= fx1; x++) {
          const t = terrainAt(sim.map, x + 0.5, y + 0.5);
          if (y < fy0 || (x > fx0 && x < fx1 && y > fy0 && y < fy1)) expect(t).toBe(Terrain.Open);
          else if (t !== Terrain.Fence) { expect(t).toBe(Terrain.Open); gate++; }
        }
      }
      expect(gate).toBeGreaterThanOrEqual(3);
      // A train's engine starts short of the yard's town by livery.trainBeforeTownTiles.
      const lead = config.values.livery.trainBeforeTownTiles;
      expect(sim.state.world.trains.some((tr) => tr.d <= town.d - lead + 1 && tr.d > town.d - lead - 20)).toBe(true);
      expect(Math.hypot(town.x - yard.x, town.y - yard.y)).toBeLessThan(town.radiusTiles + 240);
      const route = sim.map.routes.get(town.route)!;
      for (let d = 0; d < route.length; d += 2) {
        const p = trackAt(route, d);
        expect(Math.max(Math.abs(p.x - yard.x), Math.abs(p.y - yard.y))).toBeGreaterThan(yard.half + 3);
      }
    });
  }

  it('the fence stops the horse without hurting it', () => {
    const { map } = generateLine('livery-0', settings);
    const sim = createSim({ map, config, seed: 'livery-0', playerIds: [1] });
    const yard = map.livery!;
    // Ride hard at the back fence (up the world's -y), away from the gate.
    const steer: Command = { type: 'steer', x: 0, y: -127 };
    let hurt = false;
    for (let t = 0; t < 60 * 6; t++) {
      const r = sim.step([{ player: 1, commands: t === 0 ? [steer] : [] }]);
      if (r.events.some((e) => e.type === 'DamageDealt')) hurt = true;
    }
    const h = sim.state.world.horses[0]!;
    expect(hurt).toBe(false);
    expect(h.y).toBeGreaterThan(yard.y - yard.half - 1);
    expect(isSolid(Terrain.Fence)).toBe(true);
  });

  it('without towns.livery the spawn stays beside the track', () => {
    const towns = { ...settings.line.towns };
    delete towns.livery;
    const { map } = generateLine('livery-0', { ...settings, line: { ...settings.line, towns } });
    expect(map.livery).toBeUndefined();
  });
});
