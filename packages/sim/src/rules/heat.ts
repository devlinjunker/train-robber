// Heat and the countdown (U1, U3). Heat only ever goes up through raiseHeat, so every gain is one
// HeatChanged event with its cause. Since phase 2 M6b heat never touches the clock (G34): it is the
// record of this robbery, read by the guards by band (heatBandIndex) and rolled for wanted at the
// run's end (heatRollValue).
import { runSeed, seedRng, nextU32 } from '../rng';
import type { GameState, HeatBandIndex, HeatCause, HeatSource, PlayerState, RunState, SimConfig, SimEvent, TrainState } from '../types';
import type { WorldMap } from '../world/map';
import { escaping } from '../world/mount';
import { routeOf, trainLengthOf } from '../world/trains';
import { lineSecondsBetween, yardsOn } from '../world/yard';

/** What these helpers need from the tick; the run system's context satisfies it. */
export interface HeatCtx {
  state: GameState;
  config: SimConfig;
  emit(ev: SimEvent): void;
}

export const HEAT_SOURCES: readonly HeatSource[] = ['shotFired', 'alarmRaised', 'playerSpotted', 'actorKilled', 'lootTaken'];

/** The heat band for `heat`: 0 low, 1 mid, 2 high, split at `heat.bandEdgeShares` of maxHeat (G52). */
export function heatBandIndex(heat: number, cfg: SimConfig['values']['heat']): HeatBandIndex {
  const share = cfg.maxHeat > 0 ? heat / cfg.maxHeat : 0;
  const [low = 1 / 3, mid = 2 / 3] = cfg.bandEdgeShares;
  return share < low ? 0 : share < mid ? 1 : 2;
}

/** The chance a run end's heat roll hits: heat as a share of maxHeat, 0 to 1 (G35). */
export function heatRollChance(heat: number, cfg: SimConfig['values']['heat']): number {
  return cfg.maxHeat > 0 ? Math.max(0, Math.min(1, heat / cfg.maxHeat)) : 0;
}

/**
 * The heat roll for run `runNumber` of a session seeded `seed`, 0 to 1: from its own stream of the
 * run's seed, so it never shifts any other draw and a replay rolls the same.
 */
export function heatRollValue(seed: string, runNumber: number): number {
  return nextU32(seedRng(`${runSeed(seed, runNumber)}/heatRoll`), 'misc') / 4294967296;
}

/** The run's whole countdown: the train's `countdown.baseSec` x `countdown.scale` (U1, U7). */
export function runCountdownSec(config: SimConfig, trainType: string): number {
  return config.values.trains[trainType]!.countdown.baseSec * config.values.countdown.scale;
}

/** A town closer than this many seconds of train travel is skipped, so the clock never starts nearly empty. */
export const LINE_CLOCK_MIN_SEC = 30;

/** The trainClock variant (G6); the pre-G6 `countdown.lineClock` wins when a config sets it. */
export function trainClockOf(config: SimConfig): 'fixed-countdown' | 'next-town' {
  const c = config.values.countdown;
  if (c.lineClock) return c.lineClock === 'town' ? 'next-town' : 'fixed-countdown';
  return c.trainClock;
}

/**
 * The next-town clock (trainClock `next-town` on an open line): the next town at least
 * LINE_CLOCK_MIN_SEC ahead of the train, else the town at the end of the line, and the train's time
 * to reach it. On a line without an end town, `end` (the end of the line) stands in for it. Null on
 * loops, or under the fixed countdown.
 */
export function lineClock(map: WorldMap, config: SimConfig, train: TrainState): { to: string; sec: number } | null {
  if (!map.openLine || trainClockOf(config) !== 'next-town') return null;
  const { route } = routeOf(map, config, train);
  const tc = townClockOf(config), at = clockD(config, train);
  const ahead = map.towns.filter((t) => t.route === route.id && t.d > at);
  // `refuse`: commit is refused near a town (nearingTown), so the next town is always the target.
  // Town law: the next town is always the target too; there the lawmen step on instead of the run ending.
  const town = (tc.near === 'refuse' || townLawOn(map, config) ? ahead[0] : ahead.find((t) => secondsTo(map, config, train, at, t.d) >= tc.minSec)) ?? ahead.find((t) => t.end === 'end');
  const to = town?.id ?? 'end';
  return { to, sec: lineClockSec(map, config, train, to) };
}

/** Town law is on for this map: an open line with towns, `townLaw.enabled`, and the next-town clock. */
export function townLawOn(map: WorldMap, config: SimConfig): boolean {
  return yardsOn(map, config) && trainClockOf(config) === 'next-town';
}

/** Seconds `train` takes from `from` to `to` along its line, slowing through towns with town law. */
function secondsTo(map: WorldMap, config: SimConfig, train: TrainState, from: number, to: number): number {
  return lineSecondsBetween(map, config, config.values.trains[train.type]!.speedTilesPerTick, from, to);
}

/** `countdown.townClock`, or how G6 shipped when a config has none or turns it off. */
export function townClockOf(config: SimConfig): { from: 'engine' | 'last-car'; minSec: number; near: 'skip' | 'refuse' } {
  const c = config.values.countdown.townClock;
  return c?.enabled ? { from: c.from, minSec: c.minTicks / config.values.sim.tickRateHz, near: c.near } : { from: 'engine', minSec: LINE_CLOCK_MIN_SEC, near: 'skip' };
}

/** Where along its route the next-town clock measures `train` from: the engine, or the back of the last car. */
function clockD(config: SimConfig, train: TrainState): number {
  return townClockOf(config).from === 'last-car' ? train.d - trainLengthOf(config, train) : train.d;
}

/**
 * With townClock `refuse`: the train is within `minSec` of its next town (measured from where the
 * clock measures), or partway through it, so commit is refused until it is past.
 */
export function nearingTown(map: WorldMap, config: SimConfig, train: TrainState): boolean {
  if (!map.openLine || trainClockOf(config) !== 'next-town') return false;
  const tc = townClockOf(config);
  if (tc.near !== 'refuse') return false;
  const { route } = routeOf(map, config, train);
  const at = clockD(config, train);
  const town = map.towns.find((t) => t.route === route.id && !t.end && t.d > at);
  return !!town && secondsTo(map, config, train, at, town.d) < tc.minSec;
}

/** Seconds until `train` (its engine, or its last car with townClock `last-car`) reaches town `to` (or the end of its line with `end`), never below 0. */
export function lineClockSec(map: WorldMap, config: SimConfig, train: TrainState, to: string): number {
  const { route } = routeOf(map, config, train);
  const d = map.towns.find((t) => t.id === to)?.d ?? route.length;
  return Math.max(0, secondsTo(map, config, train, clockD(config, train), d));
}

/**
 * The one way heat goes up: add `amount`, clamped to `heat.maxHeat`, and emit HeatChanged with the
 * cause when anything was added. No run, no heat. Returns what was actually added.
 */
export function raiseHeat(ctx: HeatCtx, amount: number, cause: HeatCause): number {
  const run = ctx.state.run;
  if (!run || !(amount > 0)) return 0;
  const before = run.heat;
  run.heat = Math.min(ctx.config.values.heat.maxHeat, before + amount);
  const delta = run.heat - before;
  if (delta > 0) ctx.emit({ type: 'HeatChanged', tick: ctx.state.tick, heat: run.heat, delta, cause });
  return delta;
}

/** Raise heat by the amount `heat.sources` gives an event (for loot, guards and combat as they land). */
export function raiseHeatFor(ctx: HeatCtx, source: HeatSource): number {
  return raiseHeat(ctx, ctx.config.values.heat.sources[source], source);
}

/**
 * G30 hook: true once heat reaches `heat.boardingResistanceAt`. Nothing acts on it until combat
 * (phase 3), when guards shoot at a rider trying to board; off by default.
 */
export function boardingResistanceActive(run: RunState | null, cfg: SimConfig['values']['heat']): boolean {
  const at = cfg.boardingResistanceAt;
  return !!run && at !== null && at !== undefined && run.heat >= at;
}

/**
 * U3: the player is already escaping, so expiry waits up to `countdown.graceTicks`. That is while
 * the horse is alongside and the player is within `extraction.doorReachTiles` of a door on its side (G18).
 */
export function graceApplies(state: GameState, map: WorldMap, config: SimConfig, p: PlayerState): boolean {
  return escaping(state, map, config, p);
}

/**
 * Before run end each tick: start the clock on boarding when `countdown.startsAt` is `boarding`,
 * and drain the countdown one second a second. Expiry itself is a run end, decided in the run end
 * system with `countdownExpired`.
 */
export function countdownSystem(ctx: HeatCtx & { map?: WorldMap }): void {
  const { state, config } = ctx;
  const run = state.run;
  if (!run || run.phase === 'ended') return;
  const v = config.values;
  // Extracting is still aboard: the player is on the train until the mount lands.
  const aboard = run.phase === 'aboard' || run.phase === 'extracting';
  if (!run.clockRunning && aboard) run.clockRunning = v.countdown.enabled;
  if (run.clockRunning && run.countdownSec > 0) {
    // The next-town clock counts down to a place: it is the train's time to get there. Worked out from
    // where the train is, so it reads right however the clock started. Heat never changes any clock (M6b).
    const train = run.clockTo !== undefined && ctx.map ? state.world.trains.find((t) => t.id === run.trainId) : undefined;
    if (train && ctx.map) run.countdownSec = lineClockSec(ctx.map, config, train, run.clockTo!);
    else run.countdownSec = Math.max(0, run.countdownSec - 1 / v.sim.tickRateHz);
  }
}

/**
 * True when the run should end as `expired` this tick: the clock is at zero and the grace window
 * does not hold it. Inside grace, each tick waited counts toward `countdown.graceTicks`.
 */
export function countdownExpired(ctx: HeatCtx & { map: WorldMap }, p: PlayerState): boolean {
  const run = ctx.state.run;
  if (!run || !run.clockRunning || run.countdownSec > 0) return false;
  // Town law: a town's lawmen board instead (townLawSystem); only the end of the line still ends the run.
  if (run.clockTo !== undefined && townLawOn(ctx.map, ctx.config) && !ctx.map.towns.find((t) => t.id === run.clockTo)?.end && run.clockTo !== 'end') return false;
  if (graceApplies(ctx.state, ctx.map, ctx.config, p) && run.graceTicks < ctx.config.values.countdown.graceTicks) {
    run.graceTicks += 1;
    return false;
  }
  return true;
}
