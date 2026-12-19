// `boarding.ease` (friend's playtest, 2026-12-19): the first landed jumps get a wider, slower meter
// and softer failed jumps and train hits, fading out one step per landing; counted over the save or
// over the current outlaw's life.
import { describe, it, expect } from 'vitest';
import {
  boardingEase, boardingSweepPeriods, boardingZoneWidths, collisionDamage, createSim, easeScale, entryPointWorld, targetZoneWidths,
  type Command, type GameState, type PersistentState, type Sim, type SimConfig, type SimEvent,
} from '../src';
import { testConfig, testMap } from './fixtures';

const base = testConfig();
type Ease = SimConfig['values']['boarding']['ease'];
const EASE: Ease = { enabled: true, scope: 'save', boardings: 4, zoneScale: 2.5, sweepScale: 1.5, failDamageScale: 0.5, trainHitScale: 0.5 };
const cfg = (ease: Partial<Ease> = {}): SimConfig => testConfig({}, 'ease', { boarding: { ...base.values.boarding, ease: { ...EASE, ...ease } } });

const SPAWN = { x: 116, y: 22 };
const map = testMap(undefined, SPAWN);
const S = (sim: Sim) => sim.state as GameState;
const horse = (sim: Sim) => S(sim).world.horses[0]!;
const rp = (sim: Sim) => S(sim).run!.players[1]!;
const step = (sim: Sim, ...commands: Command[]) => sim.step([{ player: 1, commands }]).events;

/** Committed beside car 1's left door, speed matched, with `persistent` as the save stands. */
function approach(c: SimConfig, persistent?: PersistentState): Sim {
  const sim = createSim({ config: c, map, seed: 'ease', playerIds: [1], ...(persistent ? { persistent } : {}) });
  S(sim).world.trains[0]!.d = 100;
  step(sim, { type: 'interact', held: true });
  const car = sim.cars()[1]!;
  const ep = entryPointWorld(car, { side: 'left', along: -0.5 });
  Object.assign(horse(sim), { x: ep.x + car.uy, y: ep.y - car.ux, hx: car.ux, hy: car.uy, speed: 9, cruiseTarget: 9 });
  step(sim);
  return sim;
}

/** Jump with the zones centred and the marker at `phase` (0.4 samples 0.8: outside the normal good zone). */
function jumpAt(sim: Sim, phase: number): SimEvent[] {
  rp(sim).meter.zoneCentre = 0.5;
  rp(sim).meter.phase = phase;
  return step(sim, { type: 'jump' });
}
const attempt = (ev: SimEvent[]) => ev.find((e) => e.type === 'BoardingAttempt');

describe('boarding ease', () => {
  it('is off by default and with no counts: the normal meter', () => {
    expect(base.values.boarding.ease.enabled).toBe(false);
    expect(boardingEase(base, {})).toBe(0);
    expect(boardingZoneWidths(base, {})).toEqual(base.values.boarding.meter.zoneWidths);
    expect(boardingSweepPeriods(base, {})).toEqual(base.values.boarding.meter);
    expect(boardingEase(cfg(), undefined)).toBe(0);
  });

  it('fades out evenly over `boardings` landings, counted over the save or this life', () => {
    const c = cfg();
    expect([0, 1, 2, 3, 4, 9].map((n) => boardingEase(c, { boardingsLanded: n }))).toEqual([1, 0.75, 0.5, 0.25, 0, 0]);
    // Scope save ignores the life's start; scope life counts from it.
    expect(boardingEase(c, { boardingsLanded: 6, lifeBoardingsAtStart: 5 })).toBe(0);
    expect(boardingEase(cfg({ scope: 'life' }), { boardingsLanded: 6, lifeBoardingsAtStart: 5 })).toBe(0.75);
    expect(easeScale(2.5, 1)).toBe(2.5);
    expect(easeScale(2.5, 0.5)).toBe(1.75);
    expect(easeScale(0.5, 0)).toBe(1);
  });

  it('widens the zones (good capped at 90%) and slows the sweep while it lasts', () => {
    const c = cfg();
    const [p, g] = base.values.boarding.meter.zoneWidths;
    expect(boardingZoneWidths(c, { boardingsLanded: 0 })).toEqual([p * 2.5, g * 2.5]);
    expect(boardingZoneWidths(cfg({ zoneScale: 10 }), { boardingsLanded: 0 })[1]).toBe(0.9);
    expect(targetZoneWidths(c, 'ladder', { boardingsLanded: 0 })).toEqual([p * 2.5, p * 2.5]);
    const m = base.values.boarding.meter;
    expect(boardingSweepPeriods(c, { boardingsLanded: 2 })).toEqual({ sweepPeriodTicks: Math.round(m.sweepPeriodTicks * 1.25), matchedSweepPeriodTicks: Math.round(m.matchedSweepPeriodTicks * 1.25) });
  });

  it('a jump the normal meter fails lands on the eased meter, and counts toward the save', () => {
    expect(attempt(jumpAt(approach(base), 0.4))).toMatchObject({ result: 'fail' });
    const sim = approach(cfg());
    expect(attempt(jumpAt(sim, 0.4))).toMatchObject({ result: 'good' });
    expect(S(sim).persistent.boardingsLanded).toBe(1);
    // Once the ease has faded, the same jump fails again.
    expect(attempt(jumpAt(approach(cfg(), { wantedLevel: 0, bank: 0, lifetimeEarned: 0, boardingsLanded: 4 }), 0.4))).toMatchObject({ result: 'fail' });
  });

  it('a landing counts with the ease off too, so turning it on later knows the player', () => {
    const sim = approach(base);
    jumpAt(sim, 0.25);
    expect(S(sim).persistent.boardingsLanded).toBe(1);
  });

  it('a failed jump costs less while eased', () => {
    const full = base.values.health.max * base.values.boarding.failure.damageFraction;
    const hit = (ev: SimEvent[]) => ev.find((e) => e.type === 'DamageDealt');
    expect(hit(jumpAt(approach(cfg({ zoneScale: 1 })), 0.4))).toMatchObject({ amount: full * 0.5, cause: 'boarding' });
    expect(hit(jumpAt(approach(base), 0.4))).toMatchObject({ amount: full });
  });

  it('the train hit scale applies to train cars, not rocks', () => {
    const c = base.values.collision, max = base.values.health.max;
    expect(collisionDamage(c, max, 'train', c.fullImpactTilesPerSec)).toBe(Math.round(max * c.damageFraction));
    // The scaling itself lives in collisionSystem; check its rule on the numbers it uses.
    expect(Math.max(1, Math.round(collisionDamage(c, max, 'train', c.fullImpactTilesPerSec) * easeScale(EASE.trainHitScale, 1)))).toBe(Math.round(max * c.damageFraction * 0.5));
  });
});
