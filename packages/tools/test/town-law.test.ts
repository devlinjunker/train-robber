// Town law (thread "Rethink train length versus towns", Devlin 2026-12-11): trains slow through towns,
// lawmen step on at the platform and off at the far sign, a run aboard carries on to the next town,
// and committing inside a town's limits is witnessed.
import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { resolveMapGen, type MapDef } from '@train-robber/config';
import { generateLine } from '@train-robber/mapgen';
import {
  carFrame, createSim, heatBandIndex, LAW_FROM_BACK, lawmanBackCar, lawmenWaitingFor, lineTicksTo, makeLawman, lineDistanceAfter, routeOf, townYards, trackAt, trainLengthOf, trainSpeedNow,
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
  it('is on in alpha-default with Devlin\'s numbers: 3.5 tiles/s through town, lawmen at 1.75 tiles/s, two at the front and one at the middle, a fourth from the back at high heat', () => {
    expect(law.enabled).toBe(true);
    expect(law.yardSpeedTilesPerTick * config.values.sim.tickRateHz).toBeCloseTo(3.5, 9);
    expect(law.walkTilesPerSec).toBe(1.75);
    expect(law.outsideSeenSec).toBe(2.5);
    expect(law.easeTiles).toBe(60);
    expect(config.values.trains['mail-express']!.carCount).toBe(5);
    expect(law.boardAt).toEqual([0, 0, 0.5]);
    expect(law.boardAtByHeatBand).toEqual([[], [], []]);
    expect(law.fromBackByHeatBand).toEqual([0, 0, 1]);
    expect(law.quietAfterSec).toBe(60);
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
    const ease = law.easeTiles!, yard = law.yardSpeedTilesPerTick * 60;
    const speed = (d: number) => trainSpeedNow(sim.map, config, { ...train, d });
    expect(speed(y.a - ease - 1)).toBeCloseTo(9, 9);
    expect(speed(y.a)).toBeCloseTo(yard, 6);
    expect(speed(t.d)).toBeCloseTo(yard, 9);
    expect(speed(y.b)).toBeCloseTo(yard, 6);
    expect(speed(y.b + ease + 1)).toBeCloseTo(9, 9);
    // It eases (Devlin, PR #92): slowing down steadily before the near sign, speeding up steadily after the yard.
    let last = Infinity;
    for (let d = y.a - ease; d <= y.a; d += 5) { const v = speed(d); expect(v).toBeLessThanOrEqual(last + 1e-9); expect(v).toBeGreaterThanOrEqual(yard - 1e-9); last = v; }
    expect(speed(y.a - ease / 2)).toBeGreaterThan(yard + 1);
    expect(speed(y.a - ease / 2)).toBeLessThan(9 - 1);
    // Step by step, the train never jumps more than a little speed between ticks.
    const v0 = config.values.trains['mail-express']!.speedTilesPerTick;
    let d = y.a - ease - 30, prev = v0;
    while (d < y.b + ease + 30) {
      const nd = lineDistanceAfter(map, config, v0, lineTicksTo(map, config, v0, d) + 1);
      expect(Math.abs((nd - d) - prev)).toBeLessThan(0.002);
      prev = nd - d; d = nd;
    }
    // Time and distance agree through a yard.
    const v = config.values.trains['mail-express']!.speedTilesPerTick;
    for (const d of [y.a - 50, y.a - ease / 2, y.a + 10, t.d, y.b - 1, y.b + ease / 3, y.b + 300]) expect(lineDistanceAfter(map, config, v, lineTicksTo(map, config, v, d))).toBeCloseTo(d, 6);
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
    expect(trainSpeedNow(createSim({ config, map, seed, playerIds: [1] }).map, config, train)).toBeCloseTo(3.5, 9);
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

  it('the platform shows each lawman until his car passes it, the same as the sweep steps them on (lawmenWaitingFor, PR #92 round 4)', () => {
    const town = towns[0]!;
    const r = ride(map, (st) => {
      const t = st.world.trains[0]!;
      st.world.trains.splice(1);
      // Short of the near sign: no train in town yet, so nobody on the platform.
      t.d = town.d - law.limitsBeforeTiles - 5;
      return t.id;
    }, 0);
    expect(lawmenWaitingFor(r.sim.map, config, r.train, 0)).toBeNull();
    let seen = 0, last = Infinity;
    for (let i = 0; i < 60 * 120 && !r.s.run?.law?.boarded.every(Boolean); i++) {
      r.sim.step([]);
      const law = r.s.run?.law;
      if (!law || law.town !== town.id) continue;
      const w = lawmenWaitingFor(r.sim.map, config, r.train, r.s.run!.heat);
      // Worked out from the train alone, it matches who has really stepped on.
      expect(w?.waiting ?? 0).toBe(law.boarded.filter((b) => !b).length);
      expect(w?.waiting ?? 0).toBeLessThanOrEqual(last);
      last = w?.waiting ?? 0;
      seen = Math.max(seen, last);
    }
    expect(seen).toBe(3);
    expect(lawmenWaitingFor(r.sim.map, config, r.train, r.s.run!.heat)).toBeNull();
  });

  it('boarding a train whose engine is already past the platform counts the witnessed heat: at high heat the lawman from the back waits too (PR #92 round 4)', () => {
    const town = towns[0]!;
    const hot = loadConfig({ preset: 'alpha-default', variants: { trainMix: 'all-mail' }, overrides: { townLaw: { witness: { heatShare: 0.9 } } } });
    const { s } = ride(map, (st) => {
      const t = st.world.trains[0]!;
      st.world.trains.splice(1);
      t.d = town.d + 60;
      return t.id;
    }, 1, undefined, hot);
    expect(heatBandIndex(s.run!.heat, hot.values.heat)).toBe(2);
    expect(s.run!.law?.boardAt).toHaveLength(4);
    expect(s.run!.law?.boardAt.at(-1)).toBe(LAW_FROM_BACK);
  });

  it('at high heat a fourth lawman steps on at the back (the caboose) and walks forward (PR #92 round 4)', () => {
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
    const train = (consist: readonly string[]) => ({ cars: [...consist] });
    // The last of them is at the back, behind every other lawman.
    expect(cars[3]).toBeGreaterThan(Math.max(...cars.slice(0, 3)));
    // He walks toward the engine: his stops run from the front to his car, and he starts heading forward.
    const someTrain = ride(map, (st) => st.world.trains[0]!.id, 1, undefined, hot).train;
    const back = lawmanBackCar(hot, train(someTrain.cars))!;
    expect(back).toBe(someTrain.cars.length - 1);
    const g = makeLawman(hot, train(someTrain.cars), back, 99, town.id, 0, 0, true)!;
    expect(g.dir).toBe(-1);
    expect(g.rounds!.at(-1)!.car).toBe(back);
    expect(g.rounds!.map((q) => q.car)).toEqual([...g.rounds!.map((q) => q.car)].sort((a, b) => a - b));
  }, 60_000);

  it('out on the train inside a town\'s limits, the lawmen aboard see you after outsideSeenSec and come after you; inside the car they do not', () => {
    const town = towns[0]!;
    const aboard = (y: number) => {
      const r = ride(map, (st) => {
        const t = st.world.trains[0]!;
        st.world.trains.splice(1);
        // The front lawmen are aboard; the last mail car is still inside the near sign.
        t.d = town.d + 110;
        return t.id;
      }, 1);
      r.s.run!.phase = 'aboard';
      r.s.world.horses[0]!.mode = 'away';
      // The last car, far from the lawmen at the front: only the town law rule can see you there.
      const last = r.train.cars.length - 2;
      r.s.players[0]!.placement = { frame: carFrame(r.train.id, last), x: 10.5, y, layer: 'interior' };
      const ev: SimEvent[] = [];
      const from = r.s.tick;
      for (let i = 0; i < 60 * 3.5; i++) ev.push(...r.sim.step([]).events);
      return { ...r, ev, from };
    };
    const out = aboard(-0.05);
    const saw = out.ev.find((e): e is Extract<SimEvent, { type: 'LawSawYou' }> => e.type === 'LawSawYou');
    expect(saw).toMatchObject({ town: town.id });
    // Not at once: long enough to cross a coupling first.
    expect(saw!.tick - out.from + 1).toBeGreaterThanOrEqual(law.outsideSeenSec! * config.values.sim.tickRateHz);
    expect(out.s.run!.guards.filter((g) => g.law === town.id).every((g) => g.state === 'alert')).toBe(true);
    const inside = aboard(3.5);
    expect(inside.ev.some((e) => e.type === 'LawSawYou')).toBe(false);
  });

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
