// M3: committing, switching trains, the boarding rule and meter, landings, health and death, cancel, quick
// retry, the car frame aboard, and snapshots taken mid-boarding.
import { describe, it, expect } from 'vitest';
import {
  boardingCheck, carToWorld, commitTarget, createSim, entryPointWorld, meterPosition, meterResult, meterZones, restoreSim, spawnTrain, switchTarget, trackAt,
  type Command, type GameState, type Sim, type SimConfig, type SimEvent,
} from '../src';
import { testConfig, testMap } from './fixtures';

const config = testConfig();
// The spawn sits 5 tiles above the top straight, level with car 1 once the train is placed.
const SPAWN = { x: 116, y: 22 };
const map = testMap(undefined, SPAWN);

/** A sim with the train's engine front at d = 100: x = 140 on the top straight, heading right. */
function setup(cfg: SimConfig = config): Sim {
  const sim = createSim({ config: cfg, map, seed: 'm3', playerIds: [1] });
  (sim.state as GameState).world.trains[0]!.d = 100;
  return sim;
}

const S = (sim: Sim) => sim.state as GameState;
const horse = (sim: Sim) => S(sim).world.horses[0]!;
const rp = (sim: Sim) => S(sim).run!.players[1]!;
const me = (sim: Sim) => S(sim).players[0]!;
const step = (sim: Sim, ...commands: Command[]) => sim.step([{ player: 1, commands }]).events;
const steps = (sim: Sim, n: number) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...step(sim)); return ev; };
const rejections = (ev: SimEvent[]) => ev.flatMap((e) => (e.type === 'CommandRejected' ? [`${e.command}: ${e.reason}`] : []));
const phases = (ev: SimEvent[]) => ev.flatMap((e) => (e.type === 'RunPhaseChanged' ? [`${e.from}>${e.to}`] : []));

/** Car 1's side doors: the middle of door cell 8, half a tile behind mid-car. */
const DOOR_ALONG = -0.5;

/** Put the horse beside car 1's door on the given side, `gap` tiles out, matching the train at `speed`. */
function alongside(sim: Sim, side: 'left' | 'right' = 'left', speed = 9, gap = 1): void {
  const car = sim.cars()[1]!;
  const ep = entryPointWorld(car, { side, along: DOOR_ALONG });
  const s = side === 'left' ? 1 : -1;
  Object.assign(horse(sim), { x: ep.x + car.uy * gap * s, y: ep.y - car.ux * gap * s, hx: car.ux, hy: car.uy, speed, cruiseTarget: speed });
}

/** Committed, beside car 1's left door and eligible. */
function approach(cfg: SimConfig = config): Sim {
  const sim = setup(cfg);
  step(sim, { type: 'interact', held: true });
  alongside(sim);
  step(sim);
  return sim;
}

/** Jump with the marker set so the sample lands in `zone` (zones centred at 0.5). */
const PHASE = { perfect: 0.25, good: 0.3, fail: 0.4 } as const;
function jump(sim: Sim, zone: keyof typeof PHASE): SimEvent[] {
  rp(sim).meter.zoneCentre = 0.5;
  rp(sim).meter.phase = PHASE[zone];
  return step(sim, { type: 'jump' });
}

describe('commit', () => {
  it('the commit query names the free train in range, and nothing when far or committed', () => {
    const sim = setup();
    expect(commitTarget(S(sim), sim.map, config, horse(sim))).toBe('blank-1');
    Object.assign(horse(sim), { x: 116, y: 10 }); // 17 tiles from the car
    expect(commitTarget(S(sim), sim.map, config, horse(sim))).toBeNull();
    Object.assign(horse(sim), { x: 116, y: 22 });
    step(sim, { type: 'startRun', trainId: 'blank-1' });
    expect(commitTarget(S(sim), sim.map, config, horse(sim))).toBeNull();
  });

  it('startRun pins the train and enters approach', () => {
    const sim = setup();
    const ev = step(sim, { type: 'startRun', trainId: 'blank-1' });
    expect(ev.map((e) => e.type)).toEqual(['RunStarted', 'RunPhaseChanged']);
    expect(phases(ev)).toEqual(['idle>approach']);
    expect(S(sim).run).toMatchObject({ trainId: 'blank-1', phase: 'approach', players: { 1: { boardingAttempts: 0 } } });
    expect(me(sim).health).toBe(100);
    expect(S(sim).world.trains[0]!.pinnedBy).toBe(1);
  });

  const commitCfg = (timerSec: number | null, closeRangeTiles: number | null, promptSwitch = false) =>
    testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec, closeRangeTiles, promptSwitch, cancelInPlace: false, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 } });

  it('with commit.timerSec 0, an idle rider commits on the first tick a train is in range, with no command', () => {
    const sim = setup(commitCfg(0, null));
    Object.assign(horse(sim), { x: 116, y: 10 }); // 17 tiles from the car
    const far = steps(sim, 5);
    expect(S(sim).run).toBeNull();
    expect(far).toEqual([]);
    Object.assign(horse(sim), { x: 116, y: 22 });
    const ev = step(sim);
    expect(phases(ev)).toEqual(['idle>approach']);
    expect(rejections(ev)).toEqual([]);
    expect(S(sim).run).toMatchObject({ trainId: 'blank-1', phase: 'approach' });
    // A quick retry ends the run 60 tiles behind the train: out of range, so it waits for the rider.
    step(sim, { type: 'quickRetry' });
    expect(S(sim).run).toBeNull();
    steps(sim, 2);
    expect(S(sim).run).toBeNull();
  });

  it('with commit.timerSec, the rider commits after staying in range that long, and leaving range resets the timer', () => {
    const sim = setup(commitCfg(0.5, null)); // 30 ticks at 60 Hz
    Object.assign(horse(sim), { x: 116, y: 18 }); // 9 tiles: in range
    steps(sim, 20);
    expect(S(sim).run).toBeNull();
    expect(S(sim).players[0]!.commitTimer).toEqual({ trainId: 'blank-1', ticks: 20 });
    Object.assign(horse(sim), { x: 116, y: 10 }); // out of range clears it
    step(sim);
    expect(S(sim).players[0]!.commitTimer).toBeNull();
    Object.assign(horse(sim), { x: 116, y: 18 });
    steps(sim, 29);
    expect(S(sim).run).toBeNull();
    expect(phases(step(sim))).toEqual(['idle>approach']);
    expect(S(sim).players[0]!.commitTimer).toBeNull();
  });

  it('with commit.closeRangeTiles, riding that close commits at once; with both null only E commits', () => {
    const sim = setup(commitCfg(null, 4));
    Object.assign(horse(sim), { x: 116, y: 18 });
    steps(sim, 30);
    expect(S(sim).run).toBeNull();
    Object.assign(horse(sim), { x: 116, y: 24 }); // 3 tiles
    expect(phases(step(sim))).toEqual(['idle>approach']);

    const manual = setup(commitCfg(null, null));
    Object.assign(horse(manual), { x: 116, y: 24 });
    steps(manual, 30);
    expect(S(manual).run).toBeNull();
    expect(phases(step(manual, { type: 'interact', held: true }))).toEqual(['idle>approach']);
  });

  it('interact while idle commits like startRun with no id', () => {
    const sim = setup();
    // Only the press commits; a release while idle does nothing.
    expect(phases(step(sim, { type: 'interact', held: false }))).toEqual([]);
    expect(phases(step(sim, { type: 'interact', held: true }))).toEqual(['idle>approach']);
    // Pressing E on the approach does nothing; releasing it is not an error.
    expect(rejections(step(sim, { type: 'interact', held: true }))).toEqual(['interact: nothing to interact with']);
    expect(rejections(step(sim, { type: 'interact', held: false }))).toEqual([]);
  });

  it('rejects out of range, a taken train, an unknown train and a second run', () => {
    const sim = setup();
    Object.assign(horse(sim), { x: 116, y: 10 });
    expect(rejections(step(sim, { type: 'startRun', trainId: 'blank-1' }))).toEqual(['startRun: out of range']);
    expect(rejections(step(sim, { type: 'startRun' }))).toEqual(['startRun: no train in range']);
    Object.assign(horse(sim), { x: 116, y: 22 });
    expect(rejections(step(sim, { type: 'startRun', trainId: 'mail-9' }))).toEqual(['startRun: no such train']);
    S(sim).world.trains[0]!.pinnedBy = 2;
    expect(rejections(step(sim, { type: 'startRun', trainId: 'blank-1' }))).toEqual(['startRun: train taken']);
    S(sim).world.trains[0]!.pinnedBy = null;
    step(sim, { type: 'startRun', trainId: 'blank-1' });
    expect(rejections(step(sim, { type: 'startRun', trainId: 'blank-1' }))).toEqual(['startRun: run active']);
    expect(S(sim).run).not.toBeNull();
  });
});

describe('boarding rule', () => {
  it('a jump with no run is rejected', () => {
    expect(rejections(step(setup(), { type: 'jump' }))).toEqual(['jump: no run']);
  });

  it('is eligible beside a door on either side at train speed', () => {
    for (const side of ['left', 'right'] as const) {
      const sim = setup();
      step(sim, { type: 'interact', held: true });
      alongside(sim, side);
      const c = boardingCheck(S(sim), sim.map, config, 'blank-1', horse(sim));
      expect(c).toMatchObject({ state: 'eligible', side, car: 1, entry: `side-${side}` });
      expect(c.distance).toBeCloseTo(1, 9);
      expect(c.speedDelta).toBeCloseTo(0, 9);
    }
  });

  it('reads too far, too fast and too slow, measuring speed along the car', () => {
    const cases: [string, (sim: Sim) => void][] = [
      ['too far', (sim) => alongside(sim, 'left', 9, 3)],
      ['too fast', (sim) => alongside(sim, 'left', 11.5)],
      ['too slow', (sim) => alongside(sim, 'left', 6.5)],
      // 9 tiles/s at 45 degrees off the track is 6.4 along it.
      ['too slow', (sim) => { alongside(sim, 'left', 9); Object.assign(horse(sim), { hx: Math.SQRT1_2, hy: -Math.SQRT1_2 }); }],
    ];
    for (const [reading, place] of cases) {
      const sim = setup();
      step(sim, { type: 'interact', held: true });
      place(sim);
      expect(boardingCheck(S(sim), sim.map, config, 'blank-1', horse(sim)).state).toBe(reading);
    }
  });

  it('rejects a jump out of range only', () => {
    const sim = setup();
    step(sim, { type: 'interact', held: true });
    alongside(sim, 'left', 9, 3);
    expect(rejections(step(sim, { type: 'jump' }))).toEqual(['jump: too far']);
    expect(S(sim).run!.phase).toBe('approach');
    expect(rp(sim).boardingAttempts).toBe(0);
  });

  it('allows a jump in range at the wrong speed, on the fast meter', () => {
    for (const speed of [11.5, 6.5]) {
      const sim = setup();
      step(sim, { type: 'interact', held: true });
      alongside(sim, 'left', speed);
      const ev = jump(sim, 'perfect');
      expect(rejections(ev)).toEqual([]);
      expect(ev.find((e) => e.type === 'BoardingAttempt')).toMatchObject({ result: 'perfect' });
      expect(S(sim).run!.phase).toBe('aboard');
    }
  });

  it('only counts doors on the side the horse is riding', () => {
    const sim = setup();
    step(sim, { type: 'interact', held: true });
    alongside(sim, 'left', 9, 1);
    // Across the car the right door is 7 tiles away; it never stands in for the left one.
    const c = boardingCheck(S(sim), sim.map, config, 'blank-1', horse(sim));
    expect(c.side).toBe('left');
    Object.assign(horse(sim), { y: horse(sim).y - 2 });
    expect(boardingCheck(S(sim), sim.map, config, 'blank-1', horse(sim))).toMatchObject({ state: 'too far', side: 'left', entry: 'side-left' });
  });
});

describe('meter', () => {
  it('sweeps back and forth over one phase', () => {
    expect([0, 0.25, 0.5, 0.75].map((p) => meterPosition(p))).toEqual([0, 0.5, 1, 0.5]);
  });

  it('centres the perfect zone in the good zone and reads each zone', () => {
    const m = { phase: 0, zoneCentre: 0.5 };
    const z = meterZones(m, [0.1, 0.25]);
    expect(z.perfect[0]).toBeCloseTo(0.45, 12); expect(z.perfect[1]).toBeCloseTo(0.55, 12);
    expect(z.good[0]).toBeCloseTo(0.375, 12); expect(z.good[1]).toBeCloseTo(0.625, 12);
    for (const [zone, phase] of Object.entries(PHASE)) expect(meterResult({ ...m, phase }, [0.1, 0.25]).result).toBe(zone);
  });

  it('sweeps slowly when speed matched, fast in range otherwise, and parks out of range keeping the zones', () => {
    const sim = approach();
    const centre = rp(sim).meter.zoneCentre;
    const m = rp(sim).meter;
    expect(m.phase).toBeCloseTo(1 / 108, 12);
    steps(sim, 10);
    expect(m.phase).toBeCloseTo(11 / 108, 12);
    // Too fast but in range: the fast period, carrying on from where the marker was.
    alongside(sim, 'left', 11.5);
    step(sim);
    expect(m.phase).toBeCloseTo(11 / 108 + 1 / 72, 12);
    // A full slow sweep wraps back to the start.
    m.phase = 1 - 0.5 / 108;
    alongside(sim);
    step(sim);
    expect(m.phase).toBeCloseTo(0.5 / 108, 12);
    alongside(sim, 'left', 9, 3);
    step(sim);
    expect(m.phase).toBe(0);
    expect(m.zoneCentre).toBe(centre);
  });

  it('places the zones at random inside the track, re-rolled only after a jump resolves', () => {
    const sim = approach();
    const centres = new Set<number>();
    const first = rp(sim).meter.zoneCentre;
    // A rejected jump keeps the zones.
    alongside(sim, 'left', 9, 3);
    step(sim, { type: 'jump' });
    expect(rp(sim).meter.zoneCentre).toBe(first);
    for (let i = 0; i < 6; i++) {
      alongside(sim);
      const before = rp(sim).meter.zoneCentre;
      centres.add(before);
      expect(before - 0.125).toBeGreaterThanOrEqual(0);
      expect(before + 0.125).toBeLessThanOrEqual(1);
      rp(sim).meter.phase = 0.4;
      rp(sim).meter.zoneCentre = 0.1; // marker at 0.83: a sure fail
      step(sim, { type: 'jump' });
      expect(rp(sim).meter.zoneCentre).not.toBe(0.1);
      me(sim).health = 100;
      steps(sim, 91);
      expect(S(sim).run!.phase).toBe('approach');
    }
    expect(centres.size).toBe(6);
  });
});

describe('landings', () => {
  it('perfect: into the car frame at the entry cell, clean, with the horse left riderless', () => {
    const sim = approach();
    const ev = jump(sim, 'perfect');
    expect(phases(ev)).toEqual(['approach>boarding', 'boarding>aboard']);
    expect(ev.find((e) => e.type === 'BoardingAttempt')).toMatchObject({ result: 'perfect', attempt: 1, meter: 0.5 });
    expect(S(sim).players[0]!.placement).toEqual({ frame: 'car:blank-1:1', x: 8.5, y: 0.5, layer: 'interior' });
    // The horse stays in the world, riderless, running off for horse.runOffSec (U4).
    expect(horse(sim).mode).toBe('physical');
    expect(S(sim).run!.horse).toMatchObject({ state: 'leaving', ticks: 179 }); // counted from the landing tick
    expect(rp(sim)).toMatchObject({ stumbleTicks: 0 });
    expect(me(sim).health).toBe(100);
    // The entry cell sits just inside the door, where the boarding rule measured.
    const at = sim.world.toWorld(S(sim), S(sim).players[0]!.placement);
    const ep = entryPointWorld(sim.cars()[1]!, { side: 'left', along: DOOR_ALONG });
    expect(Math.hypot(at.x - ep.x, at.y - ep.y)).toBeLessThan(1);
  });

  it('good: aboard with a stumble at half walk speed for stumbleSec', () => {
    const sim = approach();
    expect(jump(sim, 'good').find((e) => e.type === 'BoardingAttempt')).toMatchObject({ result: 'good' });
    expect(S(sim).run!.phase).toBe('aboard');
    // stumbleSec counts from the landing tick.
    expect(rp(sim).stumbleTicks).toBe(29);
    const p = S(sim).players[0]!.placement;
    step(sim, { type: 'move', x: 0, y: 127 }); // toward the right side, into the car
    expect(p.y - 0.5).toBeCloseTo(4 / 60, 12);
    steps(sim, 28);
    expect(rp(sim).stumbleTicks).toBe(0);
    const y = p.y;
    step(sim);
    expect(p.y - y).toBeCloseTo(8 / 60, 12);
  });

  it('good with landing.goodStumbleInTiles: staggers that far in from the door, into the open; perfect stays in the doorway', () => {
    const b = config.values.boarding;
    const cfg = testConfig({}, 'stumb001', { boarding: { ...b, landing: { ...b.landing, goodStumbleInTiles: 2 } } });
    const good = approach(cfg);
    jump(good, 'good');
    expect(S(good).players[0]!.placement).toMatchObject({ x: 8.5 });
    expect(S(good).players[0]!.placement.y).toBeCloseTo(2.5, 9);
    const perfect = approach(cfg);
    jump(perfect, 'perfect');
    expect(S(perfect).players[0]!.placement).toMatchObject({ x: 8.5, y: 0.5 });
  });

  it('fail: thrown clear, horse stunned at half speed, damage dealt, then approach again', () => {
    const sim = approach();
    const ev = jump(sim, 'fail');
    expect(phases(ev)).toEqual(['approach>boarding']);
    expect(ev.find((e) => e.type === 'DamageDealt')).toMatchObject({ target: 1, amount: 25, health: 75 });
    expect(horse(sim)).toMatchObject({ mode: 'physical', speed: 4.5, stunTicks: 90 });
    expect(S(sim).players[0]!.placement.frame).toBe('world');
    // Stunned: the throttle and steering do nothing and the speed holds at half.
    const hy = horse(sim).hy;
    step(sim, { type: 'move', x: 127, y: -127 });
    expect(rejections(step(sim, { type: 'jump' }))).toEqual(['jump: stunned']);
    const ev2 = steps(sim, 87);
    expect(horse(sim)).toMatchObject({ speed: 4.5, hy, stunTicks: 1 });
    expect(phases(ev2)).toEqual([]);
    expect(phases(step(sim))).toEqual(['boarding>approach']);
    // The train pulled ahead: about 4.5 tiles/s x 1.5 s.
    expect(boardingCheck(S(sim), sim.map, config, 'blank-1', horse(sim)).state).toBe('too far');
    step(sim);
    expect(horse(sim).speed).toBeGreaterThan(4.5); // the rider has the reins back
  });

  it('time-only failure costs no health', () => {
    const sim = approach(testConfig({}, 'test0002', { boarding: { ...config.values.boarding, failure: { stunTicks: 90, damageFraction: 0, horseSpeedScale: 0.5 } } }));
    const ev = jump(sim, 'fail');
    expect(ev.some((e) => e.type === 'DamageDealt')).toBe(false);
    expect(me(sim).health).toBe(100);
  });
});

describe('health and death', () => {
  it('a fourth failed jump kills: outcome died, then the cancel reset', () => {
    const sim = approach();
    S(sim).persistent = { wantedLevel: 2, bank: 50, lifetimeEarned: 70 };
    for (let i = 0; i < 3; i++) { jump(sim, 'fail'); steps(sim, 90); alongside(sim); }
    expect(me(sim).health).toBe(25);
    const ev = jump(sim, 'fail');
    expect(phases(ev)).toEqual(['approach>boarding', 'boarding>ended', 'ended>idle']);
    expect(ev.find((e) => e.type === 'RunEnded')).toMatchObject({ outcome: 'died', boardingAttempts: 4, retry: false });
    expect(S(sim).run).toBeNull();
    expect(horse(sim)).toMatchObject({ x: SPAWN.x, y: SPAWN.y, hx: 0, hy: -1, speed: 0, stunTicks: 0, mode: 'physical' });
    expect(S(sim).world.trains[0]!.pinnedBy).toBeNull();
    // alpha-default's died policy changes nothing persistent in phase 1.
    expect(S(sim).persistent).toEqual({ wantedLevel: 2, bank: 50, lifetimeEarned: 70 });
    // Death ends the day: the next starts at full health.
    expect(ev.filter((e) => e.type === 'DayEnded' || e.type === 'DayStarted')).toEqual([
      { type: 'DayEnded', tick: S(sim).tick - 1, player: 1, day: 1, cause: 'died', onRun: true },
      { type: 'DayStarted', tick: S(sim).tick - 1, player: 1, day: 2, health: 100 },
    ]);
    expect(me(sim)).toMatchObject({ health: 100, day: 2 });
  });

  it('health.scope day: a new run keeps the health the last one left', () => {
    const sim = approach();
    jump(sim, 'fail');
    while (S(sim).run!.phase === 'boarding') step(sim);
    expect(me(sim).health).toBe(75);
    step(sim, { type: 'cancelRun' });
    step(sim, { type: 'startRun', trainId: 'blank-1' });
    expect(S(sim).run).not.toBeNull();
    expect(me(sim)).toMatchObject({ health: 75, day: 1 });
  });

  it('health.scope run: every commit refills health, as before', () => {
    const base = testConfig();
    const cfg: SimConfig = { ...base, values: { ...base.values, health: { max: 100, scope: 'run' } } };
    const sim = approach(cfg);
    jump(sim, 'fail');
    while (S(sim).run!.phase === 'boarding') step(sim);
    expect(me(sim).health).toBe(75);
    step(sim, { type: 'cancelRun' });
    step(sim, { type: 'startRun', trainId: 'blank-1' });
    expect(me(sim).health).toBe(100);
  });
});

/** Drive a sim into each phase. */
const IN_PHASE: Record<string, () => Sim> = {
  idle: () => setup(),
  approach: () => approach(),
  boarding: () => { const sim = approach(); jump(sim, 'fail'); return sim; },
  aboard: () => { const sim = approach(); jump(sim, 'perfect'); return sim; },
};

describe('cancel', () => {
  for (const phase of ['approach', 'boarding', 'aboard']) {
    it(`from ${phase}: back to playerSpawn, mounted and stopped; the train keeps looping, unpinned`, () => {
      const sim = IN_PHASE[phase]!();
      const d = S(sim).world.trains[0]!.d;
      const ev = step(sim, { type: 'cancelRun' });
      expect(phases(ev)).toEqual([`${phase}>ended`, 'ended>idle']);
      expect(ev.find((e) => e.type === 'RunEnded')).toMatchObject({ outcome: 'cancelled', retry: false });
      expect(ev.some((e) => (e.type as string) === 'RunCancelled')).toBe(false);
      expect(S(sim).run).toBeNull();
      expect(horse(sim)).toMatchObject({ x: SPAWN.x, y: SPAWN.y, speed: 0, stunTicks: 0, mode: 'physical' });
      expect(S(sim).players[0]!.placement).toEqual({ frame: 'world', x: SPAWN.x, y: SPAWN.y, layer: 'ground' });
      expect(S(sim).world.trains[0]).toMatchObject({ pinnedBy: null });
      expect(S(sim).world.trains[0]!.d).toBeCloseTo(d + 9 / 60, 9);
    });
  }
  it('is rejected while idle with no commit prompt up', () => {
    const sim = setup();
    Object.assign(horse(sim), { x: SPAWN.x, y: SPAWN.y + 60 });
    expect(rejections(step(sim, { type: 'cancelRun' }))).toEqual(['cancelRun: no run']);
  });

  it('while idle with the commit prompt up, Esc declines that train: no auto-commit and no prompt until the rider rides out of range (Devlin, 2026-12-11)', () => {
    const cfg = testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec: 0.5, closeRangeTiles: 4, promptSwitch: false, cancelInPlace: true, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 } });
    const sim = setup(cfg);
    const target = commitTarget(S(sim), sim.map, cfg, horse(sim));
    expect(target).not.toBeNull();
    const ev = step(sim, { type: 'cancelRun' });
    expect(ev.find((e) => e.type === 'CommitDeclined')).toMatchObject({ trainId: target });
    expect(S(sim).players[0]).toMatchObject({ commitHold: target, commitDeclined: target });
    // Sitting in range does not commit.
    for (let i = 0; i < 120; i++) step(sim);
    expect(S(sim).run).toBeNull();
    // E still commits.
    step(sim, { type: 'interact', held: true });
    expect(S(sim).run?.trainId).toBe(target);
  });

  it('with commit.cancelInPlace, on the horse the rider stays put, and the train left only commits again on E until they ride out of range', () => {
    const cfg = testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec: 0.5, closeRangeTiles: 4, promptSwitch: false, cancelInPlace: true, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 } });
    const sim = setup(cfg);
    step(sim, { type: 'startRun', trainId: 'blank-1' });
    Object.assign(horse(sim), { x: 116, y: 24, speed: 0, cruiseTarget: 0 }); // 3 tiles: inside the close range
    const ev = step(sim, { type: 'cancelRun' });
    expect(ev.find((e) => e.type === 'RunEnded')).toMatchObject({ outcome: 'cancelled' });
    expect(horse(sim)).toMatchObject({ x: 116, y: 24 });
    expect(S(sim).players[0]!.commitHold).toBe('blank-1');
    // Neither the close range nor the timer recommits to it.
    expect(phases(steps(sim, 40))).toEqual([]);
    expect(S(sim).run).toBeNull();
    // E still does.
    expect(phases(step(sim, { type: 'interact', held: true }))).toEqual(['idle>approach']);
    step(sim, { type: 'interact', held: false });
    step(sim, { type: 'cancelRun' });
    // Riding out of range clears the hold, and riding back in commits as usual.
    Object.assign(horse(sim), { x: 116, y: 5 });
    step(sim);
    expect(S(sim).players[0]!.commitHold).toBeNull();
    Object.assign(horse(sim), { x: 116, y: 24 });
    expect(phases(step(sim))).toEqual(['idle>approach']);
  });

  it('with commit.cancelInPlace, recommitting to the train left picks up its clock, heat, health and meter', () => {
    const cfg = testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec: null, closeRangeTiles: null, promptSwitch: false, cancelInPlace: true, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 } });
    const sim = approach(cfg);
    jump(sim, 'fail');
    while (S(sim).run!.phase === 'boarding') step(sim);
    steps(sim, 30);
    const run = S(sim).run!;
    const before = { countdownSec: run.countdownSec, heat: run.heat, startedTick: run.startedTick, health: me(sim).health, ...rp(sim), meter: { ...rp(sim).meter } };
    expect(before.boardingAttempts).toBe(1);
    step(sim, { type: 'cancelRun' });
    expect(S(sim).players[0]!.resumeRuns).toHaveLength(1);
    steps(sim, 10);
    const ev = step(sim, { type: 'startRun', trainId: 'blank-1' });
    expect(ev.find((e) => e.type === 'RunStarted')).toMatchObject({ resumed: true });
    expect(S(sim).run).toMatchObject({ heat: before.heat, startedTick: before.startedTick });
    // The clock carries on from where it was (it drains once on the commit tick).
    expect(S(sim).run!.countdownSec).toBeCloseTo(before.countdownSec - 1 / 60, 6);
    expect(rp(sim)).toMatchObject({ boardingAttempts: 1, meter: { zoneCentre: before.meter.zoneCentre } });
    expect(me(sim).health).toBe(before.health);
    expect(S(sim).players[0]!.resumeRuns).toEqual([]);
    // Cancelled in place again, then a quick retry: the saved run is gone and the next commit is fresh.
    step(sim, { type: 'cancelRun' });
    expect(S(sim).players[0]!.resumeRuns).toHaveLength(1);
    step(sim, { type: 'quickRetry' });
    expect(S(sim).players[0]!.resumeRuns).toEqual([]);
  });

  it('with commit.cancelInPlace, aboard still goes back to playerSpawn', () => {
    const cfg = testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec: null, closeRangeTiles: null, promptSwitch: false, cancelInPlace: true, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 } });
    const sim = approach(cfg);
    jump(sim, 'perfect');
    step(sim, { type: 'cancelRun' });
    expect(horse(sim)).toMatchObject({ x: SPAWN.x, y: SPAWN.y });
    expect(S(sim).players[0]!.commitHold).toBeNull();
  });
});

describe('switching trains', () => {
  /**
   * Committed to blank-1 on the top straight, with blank-2 placed on the bottom straight, its
   * engine front at x = 130 heading left, and the horse midway between the two (19 tiles from each).
   */
  function twoTrains(cfg: SimConfig = config): Sim {
    const sim = setup(cfg);
    step(sim, { type: 'startRun', trainId: 'blank-1' });
    spawnTrain(S(sim), sim.map, cfg, 'blank', 120 + Math.PI * 20 + 30);
    Object.assign(horse(sim), { x: 130, y: 50, speed: 0, cruiseTarget: 0 });
    return sim;
  }
  const switched = (ev: SimEvent[]) => ev.flatMap((e) => (e.type === 'TrainSwitched' ? [`${e.from}>${e.to}`] : []));

  it('moves the pin to the other train and keeps the run, its start tick, health and jumps', () => {
    const sim = twoTrains();
    const run = { ...S(sim).run! };
    me(sim).health = 70; rp(sim).boardingAttempts = 2;
    steps(sim, 30);
    expect(switchTarget(S(sim), sim.map, config, horse(sim))).toBe('blank-2');
    const ev = step(sim, { type: 'switchTrain' });
    expect(switched(ev)).toEqual(['blank-1>blank-2']);
    expect(ev.map((e) => e.type)).toEqual(['TrainSwitched']);
    expect(S(sim).run).toMatchObject({ runNumber: run.runNumber, startedTick: run.startedTick, trainId: 'blank-2', phase: 'approach', players: { 1: { boardingAttempts: 2 } } });
    expect(me(sim).health).toBe(70);
    expect(S(sim).world.trains.map((t) => t.pinnedBy)).toEqual([null, 1]);
    // Tab again goes back.
    expect(switched(step(sim, { type: 'switchTrain' }))).toEqual(['blank-2>blank-1']);
  });

  it('the run ends timed from the first commit, and frees the train it ended on', () => {
    const sim = twoTrains();
    const started = S(sim).run!.startedTick;
    steps(sim, 60);
    step(sim, { type: 'switchTrain', trainId: 'blank-2' });
    steps(sim, 60);
    const ended = step(sim, { type: 'cancelRun' }).find((e) => e.type === 'RunEnded');
    expect(ended).toMatchObject({ durationTicks: S(sim).tick - 1 - started });
    expect(S(sim).world.trains.every((t) => t.pinnedBy === null)).toBe(true);
  });

  it('after a switch the boarding rule and the jump read the new train', () => {
    const sim = twoTrains();
    step(sim, { type: 'switchTrain' });
    const car = sim.cars().find((c) => c.trainId === 'blank-2' && c.index === 1)!;
    const ep = entryPointWorld(car, { side: 'left', along: 0 });
    Object.assign(horse(sim), { x: ep.x + car.uy, y: ep.y - car.ux, hx: car.ux, hy: car.uy, speed: 9, cruiseTarget: 9 });
    step(sim);
    expect(boardingCheck(S(sim), sim.map, config, 'blank-2', horse(sim)).state).toBe('eligible');
    const ev = jump(sim, 'perfect');
    expect(phases(ev)).toEqual(['approach>boarding', 'boarding>aboard']);
    expect(S(sim).players[0]!.placement.frame).toMatch(/^car:blank-2:/);
  });

  it('is refused with no run, aboard, out of range, or to the committed train', () => {
    const idle = setup();
    expect(rejections(step(idle, { type: 'switchTrain' }))).toEqual(['switchTrain: no run']);

    const sim = twoTrains();
    expect(rejections(step(sim, { type: 'switchTrain', trainId: 'blank-1' }))).toEqual(['switchTrain: already committed']);
    expect(rejections(step(sim, { type: 'switchTrain', trainId: 'blank-9' }))).toEqual(['switchTrain: no such train']);
    Object.assign(horse(sim), { x: 116, y: 10 }); // about 50 tiles from blank-2
    expect(switchTarget(S(sim), sim.map, config, horse(sim))).toBeNull();
    expect(rejections(step(sim, { type: 'switchTrain' }))).toEqual(['switchTrain: no train in range']);
    expect(rejections(step(sim, { type: 'switchTrain', trainId: 'blank-2' }))).toEqual(['switchTrain: out of range']);

    const aboard = approach();
    spawnTrain(S(aboard), aboard.map, config, 'blank', 120 + Math.PI * 20 + 30);
    jump(aboard, 'perfect');
    expect(rejections(step(aboard, { type: 'switchTrain', trainId: 'blank-2' }))).toEqual(['switchTrain: aboard']);
    expect(S(aboard).run!.trainId).toBe('blank-1');
  });

  it('with commit.autoSwitch, riding clearly closer to another train in commit range switches to it', () => {
    const auto = testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec: null, closeRangeTiles: null, promptSwitch: false, cancelInPlace: false, switchRangeTiles: 30, autoSwitch: true, autoSwitchMarginTiles: 4 } });
    const sim = twoTrains(auto);
    // Midway: neither train is in commit range or clearly closer, so nothing happens.
    expect(switched(steps(sim, 5))).toEqual([]);
    Object.assign(horse(sim), { x: 130, y: 62 });
    expect(switched(step(sim))).toEqual(['blank-1>blank-2']);
    expect(S(sim).run!.trainId).toBe('blank-2');
    // Staying there does not flip back.
    expect(switched(steps(sim, 5))).toEqual([]);
  });

  it('with commit.promptSwitch, staying in commit range of another free train for commit.switchTimerSec switches to it', () => {
    const cfg = testConfig({}, 'test0001', { commit: { rangeTiles: 12, timerSec: null, switchTimerSec: 0.5, closeRangeTiles: null, promptSwitch: true, cancelInPlace: false, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 } });
    const sim = twoTrains(cfg);
    Object.assign(horse(sim), { x: 130, y: 62 });
    expect(switched(steps(sim, 29))).toEqual([]);
    expect(S(sim).players[0]!.commitTimer).toMatchObject({ trainId: 'blank-2', ticks: 29 });
    expect(switched(step(sim))).toEqual(['blank-1>blank-2']);
    expect(S(sim).players[0]!.commitTimer).toBeNull();
    // The train just left is farther away, so it is never offered back.
    expect(switched(steps(sim, 120))).toEqual([]);
  });

  it('without commit.autoSwitch, riding closer to another train keeps the committed one', () => {
    const sim = twoTrains();
    Object.assign(horse(sim), { x: 130, y: 62 });
    expect(switched(steps(sim, 5))).toEqual([]);
    expect(S(sim).run!.trainId).toBe('blank-1');
  });

  it('works while stunned after a failed jump', () => {
    const sim = approach();
    spawnTrain(S(sim), sim.map, config, 'blank', 120 + Math.PI * 20 + 30);
    jump(sim, 'fail');
    expect(S(sim).run!.phase).toBe('boarding');
    Object.assign(horse(sim), { x: 130, y: 50 });
    expect(switched(step(sim, { type: 'switchTrain', trainId: 'blank-2' }))).toEqual(['blank-1>blank-2']);
  });
});

describe('quick retry', () => {
  for (const phase of ['idle', 'approach', 'boarding', 'aboard']) {
    for (const side of ['left', 'right'] as const) {
      it(`from ${phase} on the ${side}: ends any run, horse stopped 60 tiles behind the train on the same side`, () => {
        const sim = IN_PHASE[phase]!();
        if (phase === 'aboard') S(sim).players[0]!.placement.y = side === 'left' ? 1.5 : 4.5;
        else alongside(sim, side, horse(sim).speed);
        const ev = step(sim, { type: 'quickRetry' });
        expect(rejections(ev)).toEqual([]);
        if (phase !== 'idle') expect(ev.find((e) => e.type === 'RunEnded')).toMatchObject({ outcome: 'cancelled', retry: true });
        expect(S(sim).run).toBeNull();
        expect(S(sim).world.trains[0]!.pinnedBy).toBeNull();
        const h = horse(sim);
        expect(h).toMatchObject({ speed: 0, stunTicks: 0, mode: 'physical' });
        expect(S(sim).players[0]!.placement).toMatchObject({ frame: 'world', x: h.x, y: h.y });
        // 60 tiles behind the 64-tile train, 1.5 tiles out from its side, on the same side as before.
        // Commands apply before the train advances this tick.
        const at = trackAt(map.routes[0]!, S(sim).world.trains[0]!.d - 9 / 60 - 64 - 60);
        expect(h.hx * at.tx + h.hy * at.ty).toBeCloseTo(1, 9);
        expect(Math.hypot(h.x - at.x, h.y - at.y)).toBeCloseTo(4.5, 9);
        const left = (h.x - at.x) * at.ty - (h.y - at.y) * at.tx > 0;
        expect(left ? 'left' : 'right').toBe(side);
      });
    }
  }
  it('is rejected when playtest.quickRetry is off', () => {
    const sim = approach(testConfig({}, 'test0003', { playtest: { quickRetry: false, quickRetryGapTiles: 60, debugHeatStep: 10, initialLifetimeEarned: null, edgeGuards: false, endDayKey: true, startAboard: false } }));
    expect(rejections(step(sim, { type: 'quickRetry' }))).toEqual(['quickRetry: disabled']);
    expect(S(sim).run).not.toBeNull();
  });
});

describe('aboard', () => {
  it('walks the car frame at walk speed, screen-relative, and walls stop the player', () => {
    const sim = IN_PHASE.aboard!();
    const p = S(sim).players[0]!.placement;
    const v = 8 / 60;
    step(sim, { type: 'move', x: 0, y: 127 });
    expect(p.y).toBeCloseTo(0.5 + v, 12);
    steps(sim, 6);
    expect(p.y).toBeCloseTo(0.5 + 7 * v, 9);
    step(sim, { type: 'move', x: 127, y: 0 }); // screen right is toward the front, lower cell x
    expect(p.x).toBeCloseTo(8.5 - v, 12);
    steps(sim, 120);
    // Stopped by the front wall (col 0), less the walker's radius.
    expect(p.x).toBeGreaterThanOrEqual(1.3);
    expect(p.x).toBeLessThan(1.3 + v);
    step(sim, { type: 'move', x: 0, y: 127 });
    steps(sim, 60);
    expect(p.y).toBeLessThanOrEqual(4.7);
    expect(p.y).toBeGreaterThan(4.7 - v);
    // Cars move along the route, and the player rides with them.
    const car = sim.cars()[1]!;
    expect(sim.world.toWorld(S(sim), p)).toEqual(carToWorld(car, p.x, p.y));
    // Commands for the horse do nothing aboard; with no horse called, jumps are refused.
    expect(rejections(step(sim, { type: 'jump' }))).toEqual(['jump: no horse']);
  });

  it('walks at a share of walk speed for a partial axis (the client walks at half, runs at full)', () => {
    const sim = IN_PHASE.aboard!();
    const p = S(sim).players[0]!.placement;
    step(sim, { type: 'move', x: 0, y: 64 });
    expect(p.y).toBeCloseTo(0.5 + (64 / 127) * (8 / 60), 12);
  });

  it('the riderless horse runs off away from the train, then leaves the world after horse.runOffSec', () => {
    const sim = IN_PHASE.aboard!();
    const car = sim.cars()[1]!;
    const gap0 = Math.hypot(horse(sim).x - car.x, horse(sim).y - car.y);
    steps(sim, 120);
    const gap1 = Math.hypot(horse(sim).x - sim.cars()[1]!.x, horse(sim).y - sim.cars()[1]!.y);
    expect(gap1).toBeGreaterThan(gap0 + 5);
    expect(horse(sim).mode).toBe('physical');
    steps(sim, 70);
    expect(horse(sim).mode).toBe('away');
    expect(S(sim).run!.horse.state).toBe('away');
    // Away, it is not simulated.
    const h = { ...horse(sim) };
    steps(sim, 30);
    expect(horse(sim)).toEqual(h);
  });
});

describe('snapshots mid-boarding', () => {
  const script = (t: number): Command[] =>
    t === 0 ? [{ type: 'interact', held: true }] : t === 3 || t === 140 ? [{ type: 'jump' }] : t === 200 ? [{ type: 'move', x: 0, y: 127 }] : [];

  function play(sim: Sim, from: number, to: number) {
    for (let t = from; t < to; t++) {
      if (t === 1 || t === 110) alongside(sim); // a scripted rider keeping pace
      if (t === 2) rp(sim).meter.zoneCentre = 0.9; // the first jump samples near 0: a fail
      sim.step([{ player: 1, commands: script(t) }]);
    }
  }

  it('restoring during the stun and mid-sweep matches an uninterrupted run', () => {
    const a = setup();
    play(a, 0, 260);
    for (const cut of [2, 30, 120]) {
      const b = setup();
      play(b, 0, cut);
      const c = restoreSim(b.snapshot(), config, map);
      play(c, cut, 260);
      expect(c.hash()).toBe(a.hash());
    }
    expect(rp(a).boardingAttempts).toBe(2);
  });
});
