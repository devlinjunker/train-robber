// Devlin's PR #65 review: the only platform you can jump onto is the caboose's, the caboose comes on
// about 1 in 5 trains, a guard sometimes stands in it, and you can mount your horse from its platform.
import { describe, it, expect } from 'vitest';
import {
  cabooseShareFor, earnedThisLife, boardingCheck, carBoardingTargets, carFrame, createSim, generateGuards, mountDoor, pickTrainCars, seedRng,
  type CarPose, type Command, type GameState, type SimConfig, type SimEvent, type TrainState,
} from '../src';
import { asciiCar, OUTSIDE, TEST_CARS, TEST_MAIL_TRAIN, testConfig, testMap } from './fixtures';

type Values = SimConfig['values'];
type Train = Values['trains'][string];

/** A 16 x 6 mail car with doors on both sides and two guard spawns. */
const GUARDED = asciiCar('mail', ['#######DD#######', '#..............#', 'D..............D', 'D..............D', '#..............#', '#######DD#######'], {
  entryPoints: [{ id: 'side-left', side: 'left', cell: [8, 0] }, { id: 'side-right', side: 'right', cell: [8, 5] }, { id: 'front', side: 'front', cell: [0, 2] }, { id: 'rear', side: 'rear', cell: [15, 2] }],
  guardSpawns: [{ cell: [4, 2], facing: 'left' }, { cell: [11, 3], facing: 'right' }],
});
/** A 12 x 6 caboose with end doors and one guard spawn, like the shipped one. */
const CABOOSE = asciiCar('caboose', ['############', '#..........#', 'D..........D', 'D..........D', '#..........#', '############'], {
  entryPoints: [{ id: 'front', side: 'front', cell: [0, 2] }, { id: 'rear', side: 'rear', cell: [11, 2] }],
  guardSpawns: [{ cell: [5, 2], facing: 'right', patrol: 'rear-watch' }],
  patrols: { 'rear-watch': [[5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2]] },
});

function cfg(train: Partial<Train> = {}, platforms: Values['boarding']['targets']['platforms'] = 'caboose'): SimConfig {
  const base = testConfig();
  return testConfig({}, 'caboose1', {
    carTemplates: { ...TEST_CARS, guarded: GUARDED, 'test-caboose': CABOOSE },
    trains: { ...base.values.trains, mail: { ...TEST_MAIL_TRAIN, layouts: ['guarded'], caboose: 'test-caboose', loot: undefined, guards: { base: 0, perCar: 0.67 }, ...train } },
    trainMix: { ...base.values.trainMix, mailTrain: 'mail' },
    boarding: { ...base.values.boarding, targets: { doors: true, platforms, sideLadders: false } },
    outside: OUTSIDE,
  });
}

const WITH = ['engine', 'guarded', 'guarded', 'guarded', 'test-caboose'];
const WITHOUT = WITH.slice(0, 4);

describe('the caboose', () => {
  it.each([5.5, 10.5])('a perfect landing on its rear platform is hidden from a caboose guard at x=%s', (guardX) => {
    const c = cfg({ guards: { base: 0, perCar: 0.67, cabooseChance: 1 } });
    const sim = createSim({ config: c, map: testMap(undefined, { x: 116, y: 22 }), seed: 'cab', playerIds: [1] });
    const s = sim.state as GameState;
    const train = s.world.trains[0]!;
    train.d = 100;
    const step = (...commands: Command[]): SimEvent[] => sim.step([{ player: 1, commands }]).events;
    step({ type: 'interact', held: true });
    const car = sim.cars()[train.cars.length - 1]!;
    const target = carBoardingTargets(c, car, train.cars).find((t) => t.kind === 'platform' && t.side === 'left')!;
    const horse = s.world.horses[0]!;
    Object.assign(horse, { x: target.x + car.uy, y: target.y - car.ux, hx: car.ux, hy: car.uy, speed: 9, cruiseTarget: 9 });
    step();
    const guard = s.run!.guards.find((g) => g.car === train.cars.length - 1)!;
    Object.assign(guard, { x: guardX, y: 2.5, fx: 1, fy: 0, state: 'unaware', patrol: null });
    const rider = s.run!.players[1]!;
    rider.meter.zoneCentre = 0.5;
    rider.meter.phase = 0.25;
    expect(boardingCheck(s, sim.map, c, train.id, horse).target).toBe('platform');
    const events = step({ type: 'jump' });
    expect(events.find((e) => e.type === 'BoardingAttempt')).toMatchObject({ result: 'perfect', target: 'platform' });
    expect(events.filter((e) => e.type === 'PlayerSpotted' && e.guard === guard.id)).toEqual([]);
  });

  it('comes on cabooseShare of trains, rolled after the layouts', () => {
    let n = 0;
    const N = 1000;
    for (let i = 0; i < N; i++) {
      const cars = pickTrainCars(cfg({ cabooseShare: 0.2 }), 'mail', `c-${i}`);
      if (cars[cars.length - 1] === 'test-caboose') n++;
      expect(cars.slice(0, 4)).toEqual(pickTrainCars(cfg(), 'mail', `c-${i}`).slice(0, 4));
    }
    expect(n / N).toBeGreaterThan(0.15);
    expect(n / N).toBeLessThan(0.25);
    expect(pickTrainCars(cfg(), 'mail', 'x')).toEqual(WITH);
    expect(pickTrainCars(cfg({ cabooseShare: 0 }), 'mail', 'x')).toEqual(WITHOUT);
  });

  it('keeps each train\'s caboose presence after runs, even as earnings change', () => {
    const c = cfg({ cabooseShare: 0.2, cabooseEarly: { share: 0.8, untilEarned: 2000 } });
    const seen = new Set<boolean>();
    for (let i = 0; i < 30; i++) {
      const sim = createSim({ config: c, map: testMap(undefined, { x: 116, y: 22 }), seed: `fixed-${i}`, playerIds: [1] });
      const s = sim.state as GameState;
      const train = s.world.trains[0]!;
      const hadCaboose = train.cars[train.cars.length - 1] === 'test-caboose';
      seen.add(hadCaboose);
      for (let run = 0; run < 3; run++) {
        const car = sim.cars()[0]!;
        Object.assign(s.world.horses[0]!, { x: car.x + car.uy * (car.halfWidth + 1), y: car.y - car.ux * (car.halfWidth + 1), speed: 0 });
        sim.step([{ player: 1, commands: [{ type: 'startRun', trainId: train.id }] }]);
        expect(s.run).not.toBeNull();
        s.persistent.lifetimeEarned = 5000;
        sim.step([{ player: 1, commands: [{ type: 'cancelRun' }] }]);
        expect(train.cars[train.cars.length - 1] === 'test-caboose').toBe(hadCaboose);
      }
    }
    expect(seen).toEqual(new Set([true, false]));
  });

  it('patrols near the rear for several seconds without being assigned inter-car rounds', () => {
    const base = cfg({ guards: { base: 0, perCar: 0.67, cabooseChance: 1 } });
    const c = { ...base, values: { ...base.values, ai: { ...base.values.ai, rounds: { ...base.values.ai.rounds, share: 1, walkerChance: 1 } } } };
    const sim = createSim({ config: c, map: testMap(undefined, { x: 116, y: 22 }), seed: 'rear-watch', playerIds: [1] });
    const s = sim.state as GameState;
    s.world.trains[0]!.d = 100;
    sim.step([{ player: 1, commands: [{ type: 'interact', held: true }] }]);
    const guard = s.run!.guards.find((g) => g.car === s.world.trains[0]!.cars.length - 1)!;
    expect(guard.patrol).toBe('rear-watch');
    expect(guard.rounds).toBeNull();
    let nearRear = 0, away = 0;
    for (let i = 0; i < 600; i++) {
      sim.step([{ player: 1, commands: [] }]);
      if (guard.x >= 9) nearRear++; else away++;
    }
    expect(nearRear).toBeGreaterThanOrEqual(120);
    expect(away).toBeGreaterThan(0);
    expect(guard.car).toBe(s.world.trains[0]!.cars.length - 1);
  });

  it('is common early on and rarer as the outlaw earns more, with cabooseEarly', () => {
    const c = cfg({ cabooseShare: 0.2, cabooseEarly: { share: 0.8, untilEarned: 2000 } });
    expect(cabooseShareFor(c, 'mail', 0)).toBeCloseTo(0.8, 9);
    expect(cabooseShareFor(c, 'mail', 1000)).toBeCloseTo(0.5, 9);
    expect(cabooseShareFor(c, 'mail', 5000)).toBeCloseTo(0.2, 9);
    expect(cabooseShareFor(cfg({ cabooseShare: 0.2 }), 'mail', 0)).toBe(0.2);
    // cabooseShare 1 (the experiments' always-a-caboose setups) stays always.
    expect(cabooseShareFor(cfg({ cabooseShare: 1, cabooseEarly: { share: 0.8, untilEarned: 2000 } }), 'mail', 0)).toBe(1);
    const share = (earned: number) => {
      let n = 0;
      for (let i = 0; i < 1000; i++) { const cars = pickTrainCars(c, 'mail', `e-${i}`, earned); if (cars[cars.length - 1] === 'test-caboose') n++; }
      return n / 1000;
    };
    expect(share(0)).toBeGreaterThan(0.74);
    expect(share(0)).toBeLessThan(0.86);
    expect(share(4000)).toBeLessThan(0.26);
    // The sim reads what the outlaw has earned from the save: a new outlaw's trains have cabooses more often.
    const trains = (earned: number) => {
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const sim = createSim({ config: c, map: testMap(undefined, { x: 116, y: 22 }), seed: `s-${i}`, playerIds: [1], persistent: { wantedLevel: 0, bank: 0, lifetimeEarned: earned } });
        const t = (sim.state as GameState).world.trains[0]!;
        if (t.cars[t.cars.length - 1] === 'test-caboose') n++;
      }
      return n;
    };
    expect(trains(0)).toBeGreaterThan(trains(5000) + 15);
    // A new life (lifeEarnedAtStart, set by the host) gets the early cabooses back, however much the save has earned.
    expect(earnedThisLife({ lifetimeEarned: 5000, lifeEarnedAtStart: 4800 })).toBe(200);
    expect(earnedThisLife({ lifetimeEarned: 5000 })).toBe(5000);
    let fresh = 0;
    for (let i = 0; i < 60; i++) {
      const sim = createSim({ config: c, map: testMap(undefined, { x: 116, y: 22 }), seed: `s-${i}`, playerIds: [1], persistent: { wantedLevel: 0, bank: 0, lifetimeEarned: 5000, lifeEarnedAtStart: 5000 } });
      const t = (sim.state as GameState).world.trains[0]!;
      if (t.cars[t.cars.length - 1] === 'test-caboose') fresh++;
    }
    expect(fresh).toBe(trains(0));
  });

  it('has the only platform target with `caboose`; a train without one has none', () => {
    const pose = (cars: string[], index: number): CarPose => {
      const cols = index === 4 ? 12 : 16;
      return { trainId: 't', index, template: cars[index]!, x: 0, y: 0, ux: 1, uy: 0, halfLength: cols / 2, halfWidth: 3 };
    };
    const platforms = (c: SimConfig, cars: string[]) => cars.flatMap((_, i) => carBoardingTargets(c, pose(cars, i), cars)).filter((t) => t.kind === 'platform').map((t) => `${t.id}:${t.side}`);
    expect(platforms(cfg(), WITH)).toEqual(['platform-rear:left', 'platform-rear:right']);
    expect(carBoardingTargets(cfg(), pose(WITH, 4), WITH).filter((t) => t.kind === 'platform')).toHaveLength(2);
    expect(platforms(cfg(), WITHOUT)).toEqual([]);
    // `train-end` keeps the last car's platform whatever the car is.
    expect(platforms(cfg({}, 'train-end'), WITHOUT)).toEqual(['platform-rear:left', 'platform-rear:right']);
  });

  it('a guard stands in it with guards.cabooseChance, moved from the others; it never adds to perCar', () => {
    const train = { id: 'm', type: 'mail', cars: WITH } as unknown as TrainState;
    const guards = (c: SimConfig, seed: string) => generateGuards({ rng: seedRng(seed), persistent: { wantedLevel: 0 } } as unknown as GameState, c, train);
    const never = cfg({ guards: { base: 0, perCar: 0.67, cabooseChance: 0 } });
    const always = cfg({ guards: { base: 0, perCar: 0.67, cabooseChance: 1 } });
    const some = cfg({ guards: { base: 0, perCar: 0.67, cabooseChance: 0.3 } });
    let inCaboose = 0;
    const N = 400;
    for (let i = 0; i < N; i++) {
      // Three guarded cars at 0.67 each: two guards, with or without the caboose.
      const a = guards(never, `g-${i}`), b = guards(always, `g-${i}`), c = guards(some, `g-${i}`);
      expect([a.length, b.length, c.length]).toEqual([2, 2, 2]);
      expect(a.some((g) => g.car === 4)).toBe(false);
      expect(b.filter((g) => g.car === 4)).toHaveLength(1);
      if (c.some((g) => g.car === 4)) inCaboose++;
    }
    expect(inCaboose / N).toBeGreaterThan(0.22);
    expect(inCaboose / N).toBeLessThan(0.38);
  });

  it('you can get onto your horse from its platform, by the corner on the horse\'s side', () => {
    const c = cfg();
    const sim = createSim({ config: c, map: testMap(undefined, { x: 116, y: 22 }), seed: 'cab', playerIds: [1] });
    const s = sim.state as GameState;
    const train = s.world.trains[0]!;
    expect(train.cars[train.cars.length - 1]).toBe('test-caboose');
    const p = s.players[0]!;
    const frame = carFrame(train.id, 4);
    p.placement = { frame, x: 12.5, y: 0.5, layer: 'interior' };
    expect(mountDoor(s, sim.map, c, p, 'left')).toMatchObject({ car: 4, entry: 'platform-rear' });
    expect(mountDoor(s, sim.map, c, p, 'right')).toBeNull();
    // Mid-platform is too far from either corner; with platform landings off it is no way off.
    p.placement = { frame, x: 12.5, y: 3, layer: 'interior' };
    expect(mountDoor(s, sim.map, c, p, 'left')).toBeNull();
    p.placement = { frame, x: 12.5, y: 5.5, layer: 'interior' };
    expect(mountDoor(s, sim.map, c, p, 'right')).toMatchObject({ entry: 'platform-rear' });
    expect(mountDoor(s, sim.map, cfg({}, 'none'), p, 'right')).toBeNull();
  });
});
