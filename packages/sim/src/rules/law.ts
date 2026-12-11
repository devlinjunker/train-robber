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
import { lawmanCar, makeLawman, toTrain, trainGrid } from '../world/guards';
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

/** Where each lawman steps on for a sweep that starts at this heat: `boardAt`, then the heat band's extras. */
function lawShares(config: SimConfig, heat: number): number[] {
  const law = config.values.townLaw!;
  return [...law.boardAt, ...(law.boardAtByHeatBand[heatBandIndex(heat, config.values.heat)] ?? [])];
}

/**
 * At commit (startRun), with town law on: a train already through a town's platform with some car
 * not yet past its far sign has that town's lawmen boarding or aboard, so the run takes them on;
 * those already past the far sign are off again. Then, if any car is inside a town's limits, the
 * town sees you board: heat starts at `witness.heatShare` of maxHeat.
 */
export function lawAtCommit(ctx: LawCtx, run: RunState, train: TrainState): void {
  const { map, config } = ctx;
  if (!townLawOn(map, config)) return;
  const law = config.values.townLaw!;
  const tail = train.d - trainLengthOf(config, train);
  const town = lawTownOf(map, config, train);
  if (town) {
    const boardAt = lawShares(config, run.heat);
    run.law = { town: town.id, boardAt, boarded: boardAt.map(() => false) };
  }
  const seen = townInLimits(map, config, train.d, tail);
  if (seen && law.witness.heatShare > 0) {
    const want = law.witness.heatShare * config.values.heat.maxHeat;
    if (want > run.heat) raiseHeat(ctx, want - run.heat, 'witnessed');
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
    const car = lawmanCar(config, train.cars, share);
    if (car === null) { sweep.boarded[i] = true; return; }
    const d = carMiddleD(config, train, car);
    if (d < town.d) return;
    sweep.boarded[i] = true;
    // A run that began after he stepped on finds him that far along: yard speed is the time since.
    const yard = Math.min(config.values.trains[train.type]!.speedTilesPerTick, law.yardSpeedTilesPerTick);
    const walked = yard > 0 ? (d - town.d) / yard : 0;
    const nth = onCar.get(car) ?? 0;
    onCar.set(car, nth + 1);
    const g = makeLawman(config, train, car, nextId, town.id, walked, nth);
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
  if (sweep.boarded.every(Boolean) && !run.guards.some((g) => g.law === town.id)) {
    delete run.law;
    ctx.emit({ type: 'LawLeft', tick: state.tick, town: town.id });
  }
}

/** A lawman caught this player: with `townLaw.catchEndsRun` the run ends `caught` once they are thrown off. */
export function lawmanCatchEndsRun(config: SimConfig, guard: { law?: string }, p: PlayerState): boolean {
  return guard.law !== undefined && !!config.values.townLaw?.catchEndsRun && p.health > 0;
}

