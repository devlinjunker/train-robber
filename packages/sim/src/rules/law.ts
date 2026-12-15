// Town law (thread "Rethink train length versus towns", Devlin 2026-12-11). On an open line with
// `townLaw.enabled` and the next-town clock, reaching a town no longer ends the run. When the
// engine reaches the town's platform, the town's lawmen (`townLaw.boardAt`, more at higher heat)
// wait there and each steps onto his car as it rolls past at yard speed. They walk back through the
// train like guards, and step off at the far sign (`limitsAfterTiles` past the platform), so the
// sweep always ends inside the town. A run still aboard after that carries on to the next town.
//
// Committing while any car is inside a town's limits is witnessed: the run's heat starts at
// `townLaw.witness.heatShare` of maxHeat. A train with lawmen aboard can still be committed to.
import type { GameState, PlayerState, RunState, SimConfig, SimEvent, TrainState } from '../types';
import { LAW_FROM_BACK, Space, lawmanBackCar, lawmanCar, lawmenSeeOutside, makeLawman, toTrain, trainGrid } from '../world/guards';
import { parseCarFrame, playerSpace } from '../world/separate';
import type { MapTown, WorldMap } from '../world/map';
import { routeOf, trainLengthOf } from '../world/trains';
import { townInLimits } from '../world/yard';
import { heatBandIndex, lineClock, raiseHeat, townLawOn } from './heat';

export interface LawCtx {
  state: GameState;
  map: WorldMap;
  config: SimConfig;
  emit(ev: SimEvent): void;
}

/** Where a car's middle is along the route: lawmen step on as it passes the platform. */
function carMiddleD(config: SimConfig, train: TrainState, car: number): number {
  const grid = trainGrid(config, train.cars);
  return train.d - (grid.offsets[car]! + grid.carCols[car]! / 2);
}

/** The towns of the train's route that are not line ends, in order. */
function routeTowns(map: WorldMap, config: SimConfig, train: TrainState): MapTown[] {
  const { route } = routeOf(map, config, train);
  return map.towns.filter((t) => t.route === route.id && !t.end);
}

/** Where each lawman steps on for a sweep that starts at this heat: `boardAt`, then the heat band's extras, then any from the back (`LAW_FROM_BACK`). */
function lawShares(config: SimConfig, heat: number): number[] {
  const law = config.values.townLaw!;
  const band = heatBandIndex(heat, config.values.heat);
  const back = law.fromBackByHeatBand?.[band] ?? 0;
  return [...law.boardAt, ...(law.boardAtByHeatBand[band] ?? []), ...Array.from({ length: back }, () => LAW_FROM_BACK)];
}

/**
 * At commit (startRun), with town law on: a train already through a town's platform with some car
 * not yet past its far sign has that town's lawmen boarding or aboard, so the run takes them on;
 * those already past the far sign are off again. If any car is inside a town's limits, the town
 * sees you board first: heat starts at `witness.heatShare` of maxHeat, and the lawmen count it.
 */
export function lawAtCommit(ctx: LawCtx, run: RunState, train: TrainState): void {
  const { map, config } = ctx;
  if (!townLawOn(map, config)) return;
  const law = config.values.townLaw!;
  const tail = train.d - trainLengthOf(config, train);
  // Witnessed first, so lawmen already waiting count the heat you board with (Devlin, PR #92: a
  // high-heat commit after the engine reached the platform got no lawman from the back).
  const seen = townInLimits(map, config, train.d, tail);
  if (seen && law.witness.heatShare > 0) {
    const want = law.witness.heatShare * config.values.heat.maxHeat;
    if (want > run.heat) raiseHeat(ctx, want - run.heat, 'witnessed');
  }
  const town = lawTownOf(map, config, train);
  if (town) {
    const boardAt = lawShares(config, run.heat);
    run.law = { town: town.id, boardAt, boarded: boardAt.map(() => false) };
  }
}

/**
 * The town whose lawmen are on this train or waiting on its platform for its cars: its engine is past
 * the platform and its last car not yet past the far sign. Null with town law off.
 */
export function lawTownOf(map: WorldMap, config: SimConfig, train: TrainState): MapTown | null {
  if (!townLawOn(map, config)) return null;
  const tail = train.d - trainLengthOf(config, train);
  return routeTowns(map, config, train).find((t) => t.d <= train.d && tail <= t.d + config.values.townLaw!.limitsAfterTiles) ?? null;
}

/**
 * The lawmen still on a town's platform for this train (the view shows them, Devlin PR #92 round 4):
 * from when its engine passes the near sign, one per lawman who would board at this heat, each
 * gone once his car's middle has passed the platform (when he steps on). `law`: the run's sweep
 * on this train, whose own record of who has stepped on wins. Null when no town is waiting for it.
 */
export function lawmenWaitingFor(map: WorldMap, config: SimConfig, train: TrainState, heat: number, law: RunState['law'] | null = null): { town: string; waiting: number } | null {
  if (!townLawOn(map, config)) return null;
  const tl = config.values.townLaw!;
  const tail = train.d - trainLengthOf(config, train);
  const town = routeTowns(map, config, train).find((t) => train.d >= t.d - tl.limitsBeforeTiles && tail <= t.d + tl.limitsAfterTiles);
  if (!town) return null;
  if (law && law.town === town.id) return { town: town.id, waiting: law.boarded.filter((b) => !b).length };
  let waiting = 0;
  for (const share of lawShares(config, heat)) {
    const car = share === LAW_FROM_BACK ? lawmanBackCar(config, train) : lawmanCar(config, train.cars, share);
    if (car !== null && carMiddleD(config, train, car) < town.d) waiting++;
  }
  return waiting > 0 ? { town: town.id, waiting } : null;
}

/** Whether the town is looking: some car of this train is inside a town's limits (the commit prompt warns, and waits for E). */
export function trainInTownLimits(map: WorldMap, config: SimConfig, train: TrainState): MapTown | null {
  if (!townLawOn(map, config)) return null;
  return townInLimits(map, config, train.d, train.d - trainLengthOf(config, train));
}

/** Whether lawmen are on this train now, or waiting on the platform for its cars (the HUD's "Law aboard"). */
export function lawAboard(run: RunState | null): boolean {
  return !!run?.law;
}

/**
 * Tick system, before guards act: the engine reaching the clock's town starts its sweep and moves
 * the clock to the next town; each lawman steps on as his car passes the platform, and off at the
 * far sign. When every lawman has boarded and stepped off, the town is behind the run (`LawLeft`).
 */
export function townLawSystem(ctx: LawCtx): void {
  const { state, map, config } = ctx;
  const run = state.run;
  if (!run || run.phase === 'ended' || !townLawOn(map, config)) return;
  const train = state.world.trains.find((t) => t.id === run.trainId);
  if (!train) return;
  const law = config.values.townLaw!;
  const towns = routeTowns(map, config, train);
  // The engine reached the town the clock ran to: its lawmen step on, and the clock runs to the next town.
  const target = run.clockTo !== undefined ? towns.find((t) => t.id === run.clockTo) : undefined;
  if (target && train.d >= target.d && run.law?.town !== target.id) {
    const boardAt = lawShares(config, run.heat);
    run.law = { town: target.id, boardAt, boarded: boardAt.map(() => false) };
    const next = lineClock(map, config, train);
    if (next) { run.clockTo = next.to; run.countdownSec = next.sec; run.countdownTotalSec = next.sec; run.graceTicks = 0; }
    ctx.emit({ type: 'LawArrived', tick: state.tick, town: target.id, lawmen: boardAt.length, next: run.clockTo ?? 'end' });
  }
  const sweep = run.law;
  if (!sweep) return;
  const town = towns.find((t) => t.id === sweep.town);
  if (!town) { delete run.law; return; }
  const farSign = town.d + law.limitsAfterTiles;
  const grid = trainGrid(config, train.cars);
  // Step on: each lawman as the middle of his car passes the platform (later, when the run began after).
  let nextId = run.guards.reduce((m, g) => Math.max(m, g.id + 1), 0);
  const onCar = new Map<number, number>();
  sweep.boardAt.forEach((share, i) => {
    if (sweep.boarded[i]) return;
    const back = share === LAW_FROM_BACK;
    const car = back ? lawmanBackCar(config, train) : lawmanCar(config, train.cars, share);
    if (car === null) { sweep.boarded[i] = true; return; }
    const d = carMiddleD(config, train, car);
    if (d < town.d) return;
    sweep.boarded[i] = true;
    // A run that began after he stepped on finds him that far along: yard speed is the time since.
    const yard = Math.min(config.values.trains[train.type]!.speedTilesPerTick, law.yardSpeedTilesPerTick);
    const walked = yard > 0 ? (d - town.d) / yard : 0;
    const nth = onCar.get(car) ?? 0;
    onCar.set(car, nth + 1);
    const g = makeLawman(config, train, car, nextId, town.id, walked, nth, back);
    if (!g) return;
    // Already past the far sign: he has stepped off again.
    if (train.d - toTrain(grid, g.car, g.x) >= farSign) return;
    nextId += 1;
    run.guards.push(g);
    ctx.emit({ type: 'LawmanBoarded', tick: state.tick, guard: g.id, car: g.car, town: town.id, ...(walked > 0 ? { late: true as const } : {}) });
  });
  // Step off at the far sign, whatever he was doing.
  for (let i = run.guards.length - 1; i >= 0; i--) {
    const g = run.guards[i]!;
    if (g.law !== town.id) continue;
    if (train.d - toTrain(grid, g.car, g.x) < farSign) continue;
    run.guards.splice(i, 1);
    ctx.emit({ type: 'LawmanSteppedOff', tick: state.tick, guard: g.id, town: town.id });
  }
  lawSeesOutside(ctx, run, train, town);
  if (sweep.boarded.every(Boolean) && !run.guards.some((g) => g.law === town.id)) {
    delete run.law;
    ctx.emit({ type: 'LawLeft', tick: state.tick, town: town.id });
  }
}

/** The outside of a train: where the town sees you (inside a car it does not). */
const OUTSIDE = new Set<number>([Space.Platform, Space.Ledge, Space.Coupling, Space.Roof]);

/**
 * Out on the train in town (Devlin, PR #92: too easy to dodge the lawmen out there): the player on a
 * platform, the coupling, a ledge or a roof of a car inside the town's limits for
 * `townLaw.outsideSeenSec` is seen, and the lawmen aboard come after them for as long as they stay out.
 */
function lawSeesOutside(ctx: LawCtx, run: RunState, train: TrainState, town: MapTown): void {
  const { state, config } = ctx;
  const law = config.values.townLaw!;
  const sweep = run.law!;
  if (law.outsideSeenTicks === undefined || (run.phase !== 'aboard' && run.phase !== 'extracting')) { sweep.outsideTicks = 0; return; }
  const grid = trainGrid(config, train.cars);
  let out: { p: PlayerState; car: number } | null = null;
  for (const p of state.players) {
    const f = parseCarFrame(p.placement.frame);
    if (!f || f.trainId !== train.id || !run.players[p.id]) continue;
    const space = playerSpace(state, config, p);
    if (space === null || !OUTSIDE.has(space)) continue;
    const d = train.d - toTrain(grid, f.car, p.placement.x);
    if (d < town.d - law.limitsBeforeTiles || d > town.d + law.limitsAfterTiles) continue;
    out = { p, car: f.car };
    break;
  }
  if (!out) { sweep.outsideTicks = 0; return; }
  sweep.outsideTicks = (sweep.outsideTicks ?? 0) + 1;
  if (sweep.outsideTicks < Math.max(1, law.outsideSeenTicks)) return;
  const { p, car } = out;
  const alerted = lawmenSeeOutside(ctx, town.id, car, p.placement.x, p.placement.y, p.placement.layer === 'roof');
  if (alerted > 0) ctx.emit({ type: 'LawSawYou', tick: state.tick, player: p.id, town: town.id, alerted });
}

/** A lawman caught this player: with `townLaw.catchEndsRun` the run ends `caught` once they are thrown off. */
export function lawmanCatchEndsRun(config: SimConfig, guard: { law?: string }, p: PlayerState): boolean {
  return guard.law !== undefined && !!config.values.townLaw?.catchEndsRun && p.health > 0;
}

