// Town limits and yard speed (town law, thread "Rethink train length versus towns"). On an open line
// with `townLaw.enabled`, a town's limits run from `limitsBeforeTiles` before its platform to
// `limitsAfterTiles` past it (the far sign, where lawmen step off). Every train slows to
// `townLaw.yardSpeedTilesPerSec` from when its engine reaches the near sign until it is
// `yardTailTiles` past the far one (about a 6-car train), so the whole train crosses town slowly.
// Every train slows at the same places, so the timetable's gaps in time stay as they were.
//
// Where a train is at any time still follows from its departure tick alone: distance and time map to
// each other through the yards, piecewise linear, with no trig and no state.
import type { SimConfig } from '../types';
import type { MapTown } from './map';

/** What these read from a map: its towns, and whether it is an open line. */
export interface YardMap { readonly openLine?: unknown; readonly towns?: readonly MapTown[] }

/** A stretch where an engine runs at yard speed, from `a` to `b` along the route (`town`: the first town in it). */
export interface Yard { town: string; a: number; b: number }

/** One train type's run along the line: its speeds and the yards, in tiles per tick. */
interface Profile { v: number; y: number; yards: readonly Yard[] }

const cache = new WeakMap<object, WeakMap<object, readonly Yard[]>>();

/** Whether trains slow in towns on this map: an open line with towns, with town law on. */
export function yardsOn(map: YardMap, config: SimConfig): boolean {
  const law = config.values.townLaw;
  return !!map.openLine && !!law?.enabled && law.yardSpeedTilesPerTick > 0 && (map.towns?.length ?? 0) > 0;
}

/** The town limits along the line, in route order, merged where they meet. Empty when trains never slow. */
export function townYards(map: YardMap, config: SimConfig): readonly Yard[] {
  if (!yardsOn(map, config)) return [];
  let byConfig = cache.get(map);
  if (!byConfig) cache.set(map, byConfig = new WeakMap());
  let out = byConfig.get(config);
  if (out) return out;
  const law = config.values.townLaw!;
  const list: Yard[] = [];
  for (const t of [...map.towns!].sort((p, q) => p.d - q.d)) {
    if (t.end) continue;
    const a = t.d - law.limitsBeforeTiles, b = t.d + law.limitsAfterTiles + law.yardTailTiles;
    const last = list[list.length - 1];
    if (last && a <= last.b) last.b = Math.max(last.b, b);
    else list.push({ town: t.id, a, b });
  }
  out = list;
  byConfig.set(config, out);
  return out;
}

/** The yard an engine at `d` is in, or null. */
export function yardAt(map: YardMap, config: SimConfig, d: number): Yard | null {
  for (const y of townYards(map, config)) if (d >= y.a && d < y.b) return y;
  return null;
}

function profile(map: YardMap, config: SimConfig, speedPerTick: number): Profile {
  return { v: speedPerTick, y: Math.min(speedPerTick, config.values.townLaw?.yardSpeedTilesPerTick ?? speedPerTick), yards: townYards(map, config) };
}

/** Ticks a train of this speed takes from distance 0 to `d` (negative `d`: before the line, at full speed). */
function ticksTo(p: Profile, d: number): number {
  if (d <= 0 || p.yards.length === 0 || p.y >= p.v) return d / p.v;
  let t = 0, at = 0;
  for (const y of p.yards) {
    if (d <= y.a) break;
    t += (y.a - at) / p.v;
    const end = Math.min(d, y.b);
    t += (end - y.a) / p.y;
    at = end;
    if (d <= y.b) return t;
  }
  return t + (d - at) / p.v;
}

/** Distance along the line after `ticks` from distance 0 (negative `ticks`: before it sets out). */
function distanceAfter(p: Profile, ticks: number): number {
  if (ticks <= 0 || p.yards.length === 0 || p.y >= p.v) return ticks * p.v;
  let t = 0, at = 0;
  for (const y of p.yards) {
    const toYard = (y.a - at) / p.v;
    if (ticks <= t + toYard) return at + (ticks - t) * p.v;
    t += toYard;
    const inYard = (y.b - y.a) / p.y;
    if (ticks <= t + inYard) return y.a + (ticks - t) * p.y;
    t += inYard;
    at = y.b;
  }
  return at + (ticks - t) * p.v;
}

/** Ticks from distance 0 to `d` for a train of `speedPerTick` (tiles per tick), yards counted. */
export function lineTicksTo(map: YardMap, config: SimConfig, speedPerTick: number, d: number): number {
  return ticksTo(profile(map, config, speedPerTick), d);
}

/** Distance from 0 after `ticks` for a train of `speedPerTick` (tiles per tick), yards counted. */
export function lineDistanceAfter(map: YardMap, config: SimConfig, speedPerTick: number, ticks: number): number {
  return distanceAfter(profile(map, config, speedPerTick), ticks);
}

/** Where a train at `d` is one tick later, yards counted. */
export function advanceAlongLine(map: YardMap, config: SimConfig, speedPerTick: number, d: number): number {
  const p = profile(map, config, speedPerTick);
  if (p.yards.length === 0 || p.y >= p.v) return d + p.v;
  return distanceAfter(p, ticksTo(p, d) + 1);
}

/** Seconds a train of `speedPerTick` takes from `from` to `to` along the line (0 when `to` is behind). */
export function lineSecondsBetween(map: YardMap, config: SimConfig, speedPerTick: number, from: number, to: number): number {
  if (to <= from) return 0;
  const p = profile(map, config, speedPerTick);
  return (ticksTo(p, to) - ticksTo(p, from)) / config.values.sim.tickRateHz;
}

/** The speed along the route of a train whose engine is at `d`, in tiles per tick: yard speed inside a town's limits. */
export function speedPerTickAt(map: YardMap, config: SimConfig, speedPerTick: number, d: number): number {
  if (!yardAt(map, config, d)) return speedPerTick;
  return Math.min(speedPerTick, config.values.townLaw!.yardSpeedTilesPerTick);
}

/**
 * The town whose limits (near sign to far sign) any part of a train between `tail` and `head` is
 * in, or null: where committing is witnessed and the prompt waits for E.
 */
export function townInLimits(map: YardMap, config: SimConfig, head: number, tail: number): MapTown | null {
  if (!yardsOn(map, config)) return null;
  const law = config.values.townLaw!;
  for (const t of map.towns!) {
    if (t.end) continue;
    if (head >= t.d - law.limitsBeforeTiles && tail <= t.d + law.limitsAfterTiles) return t;
  }
  return null;
}
