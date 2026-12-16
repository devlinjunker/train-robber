// Town limits and yard speed (town law, thread "Rethink train length versus towns"). On an open line
// with `townLaw.enabled`, a town's limits run from `limitsBeforeTiles` before its platform to
// `limitsAfterTiles` past it (the far sign, where lawmen step off). Every train slows to
// `townLaw.yardSpeedTilesPerSec` from when its engine reaches the near sign until it is
// `yardTailTiles` past the far one (about a train's length), so the whole train crosses town slowly.
// It eases down to yard speed over the `easeTiles` before the near sign and back up over as many
// after (Devlin, PR #92: not a sudden drop). Every train slows at the same places, so the
// timetable's gaps in time stay as they were.
//
// Where a train is at any time still follows from its departure tick alone: distance and time map to
// each other through the yards in closed form (steady speed, or a steady change of speed in time),
// with no state.
import type { SimConfig } from '../types';
import type { MapTown } from './map';

/** What these read from a map: its towns, and whether it is an open line. */
export interface YardMap { readonly openLine?: unknown; readonly towns?: readonly MapTown[] }

/** A stretch where an engine runs at yard speed, from `a` to `b` along the route (`town`: the first town in it). */
export interface Yard { town: string; a: number; b: number }

/**
 * One piece of a train type's run along the line, from `d0` to `d1`, starting `t0` ticks after
 * distance 0: speed goes from `v0` to `v1` (tiles per tick) at a steady rate in time, so a train
 * eases into and out of yard speed (Devlin, PR #92) rather than dropping to it.
 */
interface Seg { d0: number; d1: number; v0: number; v1: number; t0: number; t1: number }

/** One train type's run along the line: its full speed and its pieces through the yards (empty: full speed all the way). */
interface Profile { v: number; segs: readonly Seg[] }

const cache = new WeakMap<object, WeakMap<object, readonly Yard[]>>();
const profiles = new WeakMap<object, WeakMap<object, Map<number, Profile>>>();

/** Whether trains slow in towns on this map: an open line with towns, with town law on. */
export function yardsOn(map: YardMap, config: SimConfig): boolean {
  const law = config.values.townLaw;
  return !!map.openLine && !!law?.enabled && law.yardSpeedTilesPerTick > 0 && (map.towns?.length ?? 0) > 0;
}

/** Tiles a train takes to ease from full speed down to yard speed (and back up after). */
function easeOf(config: SimConfig): number {
  return Math.max(0, config.values.townLaw?.easeTiles ?? 0);
}

/**
 * The town limits along the line, in route order: where engines run at yard speed. Two that meet,
 * or that leave too little room between them to speed up and slow again, are one. Empty when
 * trains never slow.
 */
export function townYards(map: YardMap, config: SimConfig): readonly Yard[] {
  if (!yardsOn(map, config)) return [];
  let byConfig = cache.get(map);
  if (!byConfig) cache.set(map, byConfig = new WeakMap());
  let out = byConfig.get(config);
  if (out) return out;
  const law = config.values.townLaw!;
  const ease = easeOf(config);
  const list: Yard[] = [];
  for (const t of [...map.towns!].sort((p, q) => p.d - q.d)) {
    if (t.end) continue;
    const a = t.d - law.limitsBeforeTiles, b = t.d + law.limitsAfterTiles + law.yardTailTiles;
    const last = list[list.length - 1];
    if (last && a - 2 * ease <= last.b) last.b = Math.max(last.b, b);
    else list.push({ town: t.id, a, b });
  }
  out = list;
  byConfig.set(config, out);
  return out;
}

/** The yard an engine at `d` is in (at yard speed, easing not counted), or null. */
export function yardAt(map: YardMap, config: SimConfig, d: number): Yard | null {
  for (const y of townYards(map, config)) if (d >= y.a && d < y.b) return y;
  return null;
}

function profile(map: YardMap, config: SimConfig, speedPerTick: number): Profile {
  let byConfig = profiles.get(map);
  if (!byConfig) profiles.set(map, byConfig = new WeakMap());
  let bySpeed = byConfig.get(config);
  if (!bySpeed) byConfig.set(config, bySpeed = new Map());
  const hit = bySpeed.get(speedPerTick);
  if (hit) return hit;
  const v = speedPerTick;
  const y = Math.min(v, config.values.townLaw?.yardSpeedTilesPerTick ?? v);
  const yards = townYards(map, config);
  const segs: Seg[] = [];
  if (yards.length && y < v) {
    const ease = easeOf(config);
    let at = 0, t = 0;
    const push = (d1: number, v0: number, v1: number) => {
      if (d1 <= at) return;
      const dt = (2 * (d1 - at)) / (v0 + v1);
      segs.push({ d0: at, d1, v0, v1, t0: t, t1: t + dt });
      at = d1; t += dt;
    };
    for (const yd of yards) {
      // Slow down over `ease` tiles before the near sign (from wherever the last yard let off), crawl through, then speed up.
      const from = Math.max(at, yd.a - ease);
      push(from, v, v);
      push(yd.a, v, y);
      push(yd.b, y, y);
      push(yd.b + ease, y, v);
    }
  }
  const out = { v, segs };
  bySpeed.set(speedPerTick, out);
  return out;
}

/** Ticks a train of this speed takes from distance 0 to `d` (negative `d`: before the line, at full speed). */
function ticksTo(p: Profile, d: number): number {
  if (d <= 0 || p.segs.length === 0) return d / p.v;
  for (const s of p.segs) {
    if (d > s.d1) continue;
    const x = d - s.d0;
    if (s.v0 === s.v1) return s.t0 + x / s.v0;
    const acc = (s.v1 * s.v1 - s.v0 * s.v0) / (2 * (s.d1 - s.d0));
    return s.t0 + (2 * x) / (s.v0 + Math.sqrt(Math.max(0, s.v0 * s.v0 + 2 * acc * x)));
  }
  const last = p.segs[p.segs.length - 1]!;
  return last.t1 + (d - last.d1) / p.v;
}

/** Distance along the line after `ticks` from distance 0 (negative `ticks`: before it sets out). */
function distanceAfter(p: Profile, ticks: number): number {
  if (ticks <= 0 || p.segs.length === 0) return ticks * p.v;
  for (const s of p.segs) {
    if (ticks > s.t1) continue;
    const tau = ticks - s.t0;
    const acc = (s.v1 - s.v0) / (s.t1 - s.t0);
    return Math.min(s.d1, s.d0 + s.v0 * tau + 0.5 * acc * tau * tau);
  }
  const last = p.segs[p.segs.length - 1]!;
  return last.d1 + (ticks - last.t1) * p.v;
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
  if (p.segs.length === 0) return d + p.v;
  return distanceAfter(p, ticksTo(p, d) + 1);
}

/** Seconds a train of `speedPerTick` takes from `from` to `to` along the line (0 when `to` is behind). */
export function lineSecondsBetween(map: YardMap, config: SimConfig, speedPerTick: number, from: number, to: number): number {
  if (to <= from) return 0;
  const p = profile(map, config, speedPerTick);
  return (ticksTo(p, to) - ticksTo(p, from)) / config.values.sim.tickRateHz;
}

/** The speed along the route of a train whose engine is at `d`, in tiles per tick: easing down to yard speed, through town, and back up. */
export function speedPerTickAt(map: YardMap, config: SimConfig, speedPerTick: number, d: number): number {
  const p = profile(map, config, speedPerTick);
  if (d <= 0) return p.v;
  for (const s of p.segs) {
    if (d > s.d1) continue;
    if (s.v0 === s.v1) return s.v0;
    const acc = (s.v1 * s.v1 - s.v0 * s.v0) / (2 * (s.d1 - s.d0));
    return Math.sqrt(Math.max(0, s.v0 * s.v0 + 2 * acc * (d - s.d0)));
  }
  return p.v;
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
