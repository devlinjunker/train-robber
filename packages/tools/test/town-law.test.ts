// Town law (thread "Rethink train length versus towns", Devlin 2026-12-11): trains slow through towns,
// lawmen step on at the platform and off at the far sign, a run aboard carries on to the next town,
// and committing inside a town's limits is witnessed.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { resolveMapGen, type MapDef } from '@train-robber/config';
import { generateLine } from '@train-robber/mapgen';
import {
  createSim, heatBandIndex, lineTicksTo, lineDistanceAfter, routeOf, townYards, trackAt, trainLengthOf, trainSpeedNow,
  type GameState, type SimEvent,
} from '@train-robber/sim';
import { CONTENT_DIR, loadConfig, readJson } from '../src/content';

const settings = resolveMapGen(readJson(join(CONTENT_DIR, 'base/map-gen.json')));
const seed = 'town-law-1';
const { map } = generateLine(seed, settings, { whole: false });
const config = loadConfig({ preset: 'alpha-default', variants: { trainMix: 'all-mail' } });
const law = config.values.townLaw!;

/** Commit to the train `pick` chooses, riding beside it, then run `ticks` collecting events; stops early when `until` says so. */
function ride(m: MapDef, pick: (s: GameState) => string, ticks: number, until?: (ev: SimEvent[]) => boolean, cfg = config) {
  const sim = createSim({ config: cfg, map: m, seed, playerIds: [1] });
  const s = sim.state as GameState;
  const id = pick(s);
  const train = s.world.trains.find((t) => t.id === id)!;
  const { route } = routeOf(sim.map, cfg, train);
  const beside = () => {
    const at = trackAt(route, train.d - 20);
    Object.assign(s.world.horses[0]!, { x: at.x - at.ty * 6, y: at.y + at.tx * 6 });
  };
  beside();
  const events: SimEvent[] = [...sim.step([{ player: 1, commands: [{ type: 'startRun', trainId: id }] }]).events];
  for (let i = 0; i < ticks && !(until?.(events)); i++) { beside(); events.push(...sim.step([]).events); }
  return { sim, s, train, events };
}

const towns = map.towns!.filter((t) => !t.end);

describe('town law', () => {
  it('is on in alpha-default with Devlin\'s numbers: 3 tiles/s through town, two lawmen at the front and one at the middle, a fourth at high heat', () => {
    expect(law.enabled).toBe(true);
    expect(law.yardSpeedTilesPerTick * config.values.sim.tickRateHz).toBe(3);
    expect(law.boardAt).toEqual([0, 0, 0.5]);
    expect(law.boardAtByHeatBand[2]).toEqual([0.67]);
    // The PR #69 stopgap is off by default.
    expect(config.values.countdown.townClock?.enabled).toBe(false);
  });

  it('slows every train to yard speed from the near sign until it is a train\'s length past the far one', () => {
    const yards = townYards(map, config);
    expect(yards.length).toBe(towns.length);
    const t = towns[0]!, y = yards[0]!;
    expect(y.a).toBe(t.d - law.limitsBeforeTiles);
    expect(y.b).toBe(t.d + law.limitsAfterTiles + law.yardTailTiles);
    const sim = createSim({ config, map, seed, playerIds: [1] });
    const train = (sim.state as GameState).world.trains[0]!;
    expect(trainSpeedNow(sim.map, config, { ...train, d: y.a - 1 })).toBeCloseTo(9, 9);
    expect(trainSpeedNow(sim.map, config, { ...train, d: t.d })).toBeCloseTo(3, 9);
    expect(trainSpeedNow(sim.map, config, { ...train, d: y.b + 1 })).toBeCloseTo(9, 9);
    // Time and distance agree through a yard.
    const v = config.values.trains['mail-express']!.speedTilesPerTick;
    for (const d of [y.a - 50, y.a + 10, t.d, y.b - 1, y.b + 300]) expect(lineDistanceAfter(map, config, v, lineTicksTo(map, config, v, d))).toBeCloseTo(d, 6);
    expect(lineTicksTo(map, config, v, y.b) - lineTicksTo(map, config, v, y.a)).toBeCloseTo((y.b - y.a) / law.yardSpeedTilesPerTick, 6);
  });

  it('at a town, lawmen step on as their cars pass the platform and off at the far sign; the run carries on, and the clock runs to the next town', () => {
    const town = towns[0]!;
    const next = towns[1]?.id ?? 'line-end';
    // A train well short of the town's limits.
    const { s, train, events } = ride(map, (st) => [...st.world.trains].filter((t) => t.d < town.d - law.limitsBeforeTiles - 300).sort((a, b) => b.d - a.d)[0]!.id, 60 * 400,
      (ev) => ev.some((e) => e.type === 'LawLeft'));
    const started = events.find((e) => e.type === 'RunStarted');
    expect(started).toBeTruthy();
    expect(events.some((e) => e.type === 'HeatChanged' && e.cause === 'witnessed')).toBe(false);
    const arrived = events.find((e): e is Extract<SimEvent, { type: 'LawArrived' }> => e.type === 'LawArrived');
    expect(arrived).toMatchObject({ town: town.id, lawmen: 3, next });
    const boarded = events.filter((e): e is Extract<SimEvent, { type: 'LawmanBoarded' }> => e.type === 'LawmanBoarded');
    expect(boarded.length).toBe(3);
    // Two at the first guarded car, one at the middle one, the middle one later.
    expect(boarded[0]!.car).toBe(boarded[1]!.car);
    expect(boarded[2]!.car).toBeGreaterThan(boarded[0]!.car);
    expect(boarded[2]!.tick).toBeGreaterThan(boarded[0]!.tick);
    const off = events.filter((e) => e.type === 'LawmanSteppedOff');
    expect(off.length).toBe(3);
    expect(events.some((e) => e.type === 'RunEnded')).toBe(false);
    expect(s.run?.clockTo).toBe(next);
    expect(s.run?.law).toBeUndefined();
    expect(s.run?.guards.some((g) => g.law !== undefined)).toBe(false);
    // Each stepped off at the far sign, inside the town's yard: the train was still slow.
    expect(trainSpeedNow(createSim({ config, map, seed, playerIds: [1] }).map, config, train)).toBeCloseTo(3, 9);
    // About a minute aboard each, walking ~3 cars (Devlin's numbers).
    const lastOn = boarded[0]!.tick, firstOff = off[0]!.tick;
    expect((firstOff - lastOn) / 60).toBeGreaterThan(30);
  }, 60_000);

  it('committing while any car is inside a town\'s limits is witnessed: heat starts with the low band full', () => {
    const town = towns[0]!;
    const { s, events } = ride(map, (st) => {
      // Put a train's engine just inside the near sign.
      // The only train on the line, so moving it overlaps no other.
      const t = st.world.trains[0]!;
      st.world.trains.splice(1);
      t.d = town.d - law.limitsBeforeTiles + 10;
      return t.id;
    }, 1);
    const w = events.find((e): e is Extract<SimEvent, { type: 'HeatChanged' }> => e.type === 'HeatChanged' && e.cause === 'witnessed');
    expect(w).toBeTruthy();
    expect(s.run!.heat).toBeCloseTo(law.witness.heatShare * config.values.heat.maxHeat, 6);
    expect(heatBandIndex(s.run!.heat, config.values.heat)).toBe(1);
  });

  it('a run that begins with the law already aboard finds them partway through the train, and none past the far sign', () => {
    const town = towns[0]!;
    const { s, events } = ride(map, (st) => {
      // The only train on the line, so moving it overlaps no other.
      const t = st.world.trains[0]!;
      st.world.trains.splice(1);
      // The engine 60 tiles past the platform: the front lawmen are aboard, the middle car not there yet.
      t.d = town.d + 60;
      return t.id;
    }, 1);
    expect(s.run!.law?.town).toBe(town.id);
    const late = events.filter((e): e is Extract<SimEvent, { type: 'LawmanBoarded' }> => e.type === 'LawmanBoarded');
    expect(late.length).toBe(2);
    expect(late.every((e) => e.late)).toBe(true);
    // Witnessed too: the train is in town.
    expect(events.some((e) => e.type === 'HeatChanged' && e.cause === 'witnessed')).toBe(true);
    // The clock runs to the next town already.
    expect(s.run!.clockTo).not.toBe(town.id);
    const train = s.world.trains.find((t) => t.id === s.run!.trainId)!;
    expect(train.d - trainLengthOf(config, train)).toBeLessThan(town.d + law.limitsAfterTiles);
  });

  it('at high heat a fourth lawman steps on, at the fifth guarded car', () => {
    const town = towns[0]!;
    const hot = loadConfig({ preset: 'alpha-default', variants: { trainMix: 'all-mail' }, overrides: { townLaw: { witness: { heatShare: 0.9 } } } });
    const { events } = ride(map, (st) => {
      // The only train on the line, so moving it overlaps no other.
      const t = st.world.trains[0]!;
      st.world.trains.splice(1);
      // Inside the limits (witnessed: heat 0.9 of max, the high band), short of the platform.
      t.d = town.d - 20;
      return t.id;
    }, 60 * 200, (ev) => ev.some((e) => e.type === 'LawLeft'), hot);
    expect(events.find((e) => e.type === 'LawArrived')).toMatchObject({ lawmen: 4 });
    const cars = events.filter((e): e is Extract<SimEvent, { type: 'LawmanBoarded' }> => e.type === 'LawmanBoarded').map((e) => e.car);
    expect(cars.length).toBe(4);
    expect(Math.max(...cars)).toBeGreaterThan(cars[2]!);
  }, 60_000);

  it('the commit prompt waits for E inside a town\'s limits: no timer, no close-range commit', () => {
    expect(heldInTown(config)).toBe(true);
    expect(heldInTown(loadConfig({ preset: 'alpha-default', variants: { trainMix: 'all-mail' }, overrides: { townLaw: { promptOnlyInLimits: false } } }))).toBe(false);
  });
});

/** Ride 3 tiles from a train just inside a town's limits for 5 s: true when no run started. */
function heldInTown(config: ReturnType<typeof loadConfig>): boolean {
  {
    const law = config.values.townLaw!;
    const town = towns[0]!;
    const sim = createSim({ config, map, seed, playerIds: [1] });
    const s = sim.state as GameState;
    const train = s.world.trains[0]!;
    s.world.trains.splice(1);
    train.d = town.d - law.limitsBeforeTiles + 30;
    const { route } = routeOf(sim.map, config, train);
    for (let i = 0; i < 60 * 5; i++) {
      const at = trackAt(route, train.d - 20);
      Object.assign(s.world.horses[0]!, { x: at.x - at.ty * 3, y: at.y + at.tx * 3 });
      sim.step([]);
    }
    return s.run === null;
  }
}
