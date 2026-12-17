// Guards walking between cars on the shipped content (issue #101, Devlin 2026-12-14): keep the
// default mix (half the patrolling guards on rounds, a walker on 1 in 2 trains), and make sure the
// whole-train walker still turns up on the default 5-car mail train, not only on the 6-car
// `train-walker` preset.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { resolveMapGen, type MapDef } from '@train-robber/config';
import { generateLine } from '@train-robber/mapgen';
import { createSim, guardedCars, routeOf, trackAt, type GameState } from '@train-robber/sim';
import { CONTENT_DIR, loadConfig, loadMapDef, readJson } from '../src/content';

const flats = loadMapDef();
const line = generateLine('rounds-line', resolveMapGen(readJson(join(CONTENT_DIR, 'base/map-gen.json'))), { whole: false }).map;

/** Commit to the first train from beside it; returns the sim and a step that keeps the horse alongside. */
function commit(preset: string, seed: string, overrides?: Record<string, unknown>, map: MapDef = flats) {
  const config = loadConfig({ preset, variants: { trainMix: 'all-mail' }, overrides });
  const sim = createSim({ config, map, seed, playerIds: [1] });
  const s = sim.state as GameState;
  const train = s.world.trains[0]!;
  const { route } = routeOf(sim.map, config, train);
  const beside = () => {
    const at = trackAt(route, train.d - 20);
    Object.assign(s.world.horses[0]!, { x: at.x - at.ty * 6, y: at.y + at.tx * 6 });
  };
  beside();
  sim.step([{ player: 1, commands: [{ type: 'startRun', trainId: train.id }] }]);
  return { config, sim, s, train, step: () => { beside(); sim.step([]); } };
}

describe('guard rounds on the shipped trains', () => {
  it('keeps the default mix: half the patrolling guards on rounds, a walker on 1 in 2 trains', () => {
    const r = loadConfig({ preset: 'alpha-default' }).values.ai.rounds;
    expect(r.share).toBe(0.5);
    expect(r.walkerChance).toBe(0.5);
  });

  it('5-car mail train: about half the trains get a walker whose rounds take in every guarded car', () => {
    let walkers = 0;
    const n = 40;
    for (let i = 0; i < n; i++) {
      const { config, s, train } = commit('alpha-default', `walker-5-${i}`);
      // Engine + 5 mail cars + caboose.
      expect(train.cars.filter((c) => c.startsWith('mail-car'))).toHaveLength(config.values.trains['mail-express']!.carCount);
      expect(config.values.trains['mail-express']!.carCount).toBe(5);
      const ws = s.run!.guards.filter((g) => g.walker);
      expect(ws.length).toBeLessThanOrEqual(1);
      if (ws.length === 0) continue;
      walkers++;
      expect(ws[0]!.rounds!.map((st) => st.car)).toEqual(guardedCars(config, train.cars));
    }
    // 0.5 per train; a wide band so a change to the rng stream doesn't break it.
    expect(walkers).toBeGreaterThanOrEqual(n * 0.25);
    expect(walkers).toBeLessThanOrEqual(n * 0.75);
  });

  it('open line with town law: the 5-car trains still get walkers', () => {
    let walkers = 0;
    for (let i = 0; i < 20; i++) {
      const { config, s, train } = commit('alpha-default', `walker-line-${i}`, undefined, line);
      expect(config.values.townLaw!.enabled).toBe(true);
      const w = s.run!.guards.find((g) => g.walker);
      if (!w) continue;
      walkers++;
      expect(w.rounds!.map((st) => st.car)).toEqual(guardedCars(config, train.cars));
    }
    expect(walkers).toBeGreaterThanOrEqual(5);
  });

  it('5-car mail train: the walker really walks into every guarded car', () => {
    // Find a seed with a walker, then give the run time to walk the train both ways.
    let found: ReturnType<typeof commit> | null = null;
    for (let i = 0; i < 20 && !found; i++) {
      const c = commit('alpha-default', `walker-walk-${i}`, { countdown: { scale: 4 } });
      if (c.s.run!.guards.some((g) => g.walker)) found = c;
    }
    expect(found).not.toBeNull();
    const { config, s, train, step } = found!;
    const id = s.run!.guards.find((g) => g.walker)!.id;
    const want = guardedCars(config, train.cars);
    const seen = new Set<number>();
    for (let t = 0; t < 60 * 400 && seen.size < want.length; t++) {
      step();
      const g = s.run?.guards.find((q) => q.id === id);
      if (!g) break;
      seen.add(g.car);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(want);
  });
});
