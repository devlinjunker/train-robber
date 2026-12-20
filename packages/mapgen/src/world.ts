// Terrain, spawn and scenery round a track, in two steps (G4):
//
// 1. `planWorld` lays out everything that is not per tile, from the seed alone: the track's samples
//    in a spatial index, the stretches, the rivers as stamps, the fords, the bridges, the towns, the
//    mesa ridges as stamps, and the player spawn. It never fills a whole-map grid.
// 2. `buildWindow` works out the tiles of any rectangle (zones, heights, forest, scenery) from the
//    plan and the tiles' positions alone, so a chunk can be built without building the map.
//
// A window gives exactly the tiles a whole-map pass gives (the G3 generator did one pass over every
// tile; a test checks the chunks against the whole map). Deterministic maths only (see dmath.ts).
import { ELEVATION_MAX, SCENERY_KINDS, ZONES, type MapGenSettings, type SceneryDef, type SceneryKind, type Zone } from '@train-robber/config';
import { dcos, dsin, fbm, hash3, hashString, PI, rng } from './dmath';
import { columnThresholds, planStretches, type StretchPlan } from './stretches';
import type { Track, Vec } from './track';

/** Levels between neighbours that make a cliff; the higher tile is blocked, as in build-maps. */
const CLIFF_LEVELS = 2;
const Z = Object.fromEntries(ZONES.map((z, i) => [z, i])) as Record<Zone, number>;
export const ZONE_INDEX = Z;
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

export interface WorldOpts {
  cols: number; rows: number; track: Track;
  /** A loop wraps distances along the track; an open line runs off both ends of the map. */
  closed: boolean;
  /** How many loops' worth of track and of map area this is: placement attempts scale with them. */
  trackScale: number; areaScale: number;
  /** The player starts between these fractions of the way along the track; null anywhere. */
  spawnAlong: readonly [number, number] | null;
  towns: MapGenSettings['line']['towns'] | null;
  /** Open line only: cut the line into stretches (G10a) when these are enabled. */
  stretches?: MapGenSettings['line']['stretches'] | null;
}

/** A town's place: a flat clearing beside the track (towns.ts makes it a town). */
export interface TownSpot {
  id: string; route: string; d: number; x: number; y: number; side: 1 | -1; radiusTiles: number;
  /** Outskirts (`towns.outskirts`): small flat lots beside the track near the town, each a disc of `radius` round (x, y); `along` from the town's middle, `side` of the track. */
  lots?: { x: number; y: number; radius: number; along: number; side: 1 | -1 }[];
  /** Dirt roads (PR #92) from the outskirts lots in toward the town, each a line of points; ground within `ROAD_HALF` of them is cleared. */
  roads?: { x: number; y: number }[][];
  /** The livery yard a new save starts in (`towns.livery`), cleared like a lot: a disc of `radius` round (x, y). */
  yard?: { x: number; y: number; radius: number };
  /** How far from (x, y) anything of the town reaches: lots, roads and the yard included (skips far tiles fast). */
  reachTiles?: number;
}

/** The livery yard as the map gives it (MapDef.livery): the corral's middle and half its side, along the world axes. */
export interface LiveryPlan { x: number; y: number; half: number; town: string; gate: 'x+' | 'x-' | 'y+' }
/** Ground behind the corral (-y) cleared for its stable, tiles; the view puts the stable there. */
export const LIVERY_STABLE_DEPTH = 7;

/** Ground within this of a road is cleared flat and open (Devlin, PR #92): the road is drawn ~1.3 tiles to each side, so this leaves room to ride beside it, clear of rocks, trees and the first rise of a hill. */
export const ROAD_HALF = 4;
/** How far out from the track a road runs beside it: clear of the cars, short of the outskirts lots. */
const ROAD_LANE_TILES = 6.5;
/** Points along a road beside the track, tiles apart, so it follows the bends. */
const ROAD_STEP_TILES = 8;
/** A spur stops this far from its lot's middle: just in front of the lot's buildings. */
const ROAD_LOT_EDGE_TILES = 4.5;

/** Distance from (px, py) to the segment a-b. */
function segDist(px: number, py: number, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2)) : 0;
  const ex = a.x + dx * t - px, ey = a.y + dy * t - py;
  return Math.sqrt(ex * ex + ey * ey);
}

interface Stretch { side: number; strip: number | null; inner: number; outer: number }

/** Ids of things filed by the cells (of `cell` tiles) their box touches. */
class CellIndex {
  private cells = new Map<number, number[]>();
  private seen: Int32Array = new Int32Array(0);
  private query = 0;
  count = 0;
  constructor(readonly cell: number) {}
  private static key(bx: number, by: number) { return bx * 100_003 + by; }
  /** File `id` under every cell the tile box [x0, x1] x [y0, y1] touches. */
  add(id: number, x0: number, y0: number, x1: number, y1: number): void {
    const c = this.cell;
    for (let by = Math.floor(y0 / c); by <= Math.floor(y1 / c); by++) {
      for (let bx = Math.floor(x0 / c); bx <= Math.floor(x1 / c); bx++) {
        const k = CellIndex.key(bx, by);
        const list = this.cells.get(k);
        if (list) list.push(id); else this.cells.set(k, [id]);
      }
    }
    this.count = Math.max(this.count, id + 1);
  }
  /** Every id filed under a cell the tile box touches, once each, in ascending order. */
  find(x0: number, y0: number, x1: number, y1: number): number[] {
    if (this.seen.length < this.count) this.seen = new Int32Array(Math.max(this.count, this.seen.length * 2));
    const q = ++this.query;
    const out: number[] = [];
    const c = this.cell;
    for (let by = Math.floor(y0 / c); by <= Math.floor(y1 / c); by++) {
      for (let bx = Math.floor(x0 / c); bx <= Math.floor(x1 / c); bx++) {
        const list = this.cells.get(CellIndex.key(bx, by));
        if (!list) continue;
        for (const id of list) if (this.seen[id] !== q) { this.seen[id] = q; out.push(id); }
      }
    }
    return out.sort((a, b) => a - b);
  }
}

/** Everything about a world that is not per tile; see the file comment. */
export interface WorldPlan {
  seed: string; s: MapGenSettings; cols: number; rows: number; closed: boolean;
  xs: readonly number[]; ys: readonly number[]; tangents: readonly Vec[]; n: number; spacing: number;
  /** Tiles within this square distance of a sample get their distance to the track. */
  band: number;
  sampleIndex: CellIndex;
  stretches: Stretch[]; stretchOf: Int32Array;
  /** River stamps: a disc of `half` round (x, y); `tag` is the crossing it belongs to. */
  stamps: { x: number[]; y: number[]; half: number[]; tag: number[] }; stampIndex: CellIndex;
  fords: { x: number; y: number; radius: number }[]; fordIndex: CellIndex;
  bridges: SceneryDef['bridges'];
  towns: TownSpot[];
  /** Mesa stamps: each marks up to three tiles from (x, y) that are at least minD from the track. */
  puts: { x: number[]; y: number[]; minD: number[] }; putIndex: CellIndex;
  /** Tiles forced open on the way from the spawn to the track. */
  spawnClear: ReadonlySet<number>;
  playerSpawn: Vec;
  /** The livery yard by the town nearest the spawn, which then starts in it; null with `towns.livery` off or no room. */
  livery: LiveryPlan | null;
  /** The line's stretches (G10a), or null on a loop or with stretches off. */
  stretchPlan: StretchPlan | null;
  /** Tiles under town buildings (y * cols + x), blocked ground: set once the towns are laid out (generate.ts). */
  townTiles?: ReadonlySet<number>;
  salts: { mud: number; rocks: number; forest: number; lakes: number; hills: number; strips: number; mesas: number; mesaTops: number; scenery: number; ground: number };
}

const SAMPLE_CELL = 16, STAMP_CELL = 32, PUT_CELL = 32;

/** The tiles of a window, row-major; `items` are its scenery, `order` the tile index each sits on. */
export interface WorldWindow {
  x0: number; y0: number; w: number; h: number;
  zones: Uint8Array; heights: Uint8Array;
  items: { kind: number[]; x: number[]; y: number[]; size: number[]; order: number[] };
}

/** Nearest track sample to each tile of a box, as the whole-map pass finds it: only samples within `band` (square) count, ties go to the earlier sample. */
function nearestIn(p: WorldPlan, x0: number, y0: number, w: number, h: number): { d2: Float64Array; near: Int32Array } {
  const d2 = new Float64Array(w * h).fill(Infinity);
  const near = new Int32Array(w * h).fill(-1);
  const { band, xs, ys, cols, rows } = p;
  const x1 = x0 + w - 1, y1 = y0 + h - 1;
  for (const i of p.sampleIndex.find(x0 - band - 1, y0 - band - 1, x1 + band + 1, y1 + band + 1)) {
    const px = xs[i]!, py = ys[i]!;
    const ax = Math.max(x0, 0, Math.floor(px - band)), bx = Math.min(x1, cols - 1, Math.floor(px + band));
    const ay = Math.max(y0, 0, Math.floor(py - band)), by = Math.min(y1, rows - 1, Math.floor(py + band));
    for (let ty = ay; ty <= by; ty++) {
      const dy = ty + 0.5 - py;
      for (let tx = ax; tx <= bx; tx++) {
        const dx = tx + 0.5 - px;
        const dd = dx * dx + dy * dy;
        const t = (ty - y0) * w + (tx - x0);
        if (dd < d2[t]!) { d2[t] = dd; near[t] = i; }
      }
    }
  }
  return { d2, near };
}

/** River depth (0 dry, 1 water, 2 deep) and distance past the river's edge for each tile of a box, from stamps up to crossing `maxTag`; fords applied when `withFords`. */
function riversIn(p: WorldPlan, x0: number, y0: number, w: number, h: number, maxTag = Infinity, withFords = true): { river: Uint8Array; riverDist: Float64Array } {
  const river = new Uint8Array(w * h);
  const riverDist = new Float64Array(w * h).fill(Infinity);
  const { cols, rows, s } = p;
  const x1 = x0 + w - 1, y1 = y0 + h - 1;
  const st = p.stamps;
  for (const k of p.stampIndex.find(x0, y0, x1, y1)) {
    if (st.tag[k]! > maxTag) continue;
    const px = st.x[k]!, py = st.y[k]!, half = st.half[k]!;
    const reach = half + s.hills.maxLevel * s.hills.tilesPerLevel + 1;
    const ax = Math.max(x0, 0, Math.floor(px - reach)), bx = Math.min(x1, cols - 1, Math.floor(px + reach));
    const ay = Math.max(y0, 0, Math.floor(py - reach)), by = Math.min(y1, rows - 1, Math.floor(py + reach));
    for (let ty = ay; ty <= by; ty++) {
      for (let tx = ax; tx <= bx; tx++) {
        const t = (ty - y0) * w + (tx - x0);
        const dd = Math.sqrt((tx + 0.5 - px) * (tx + 0.5 - px) + (ty + 0.5 - py) * (ty + 0.5 - py));
        if (dd - half < riverDist[t]!) riverDist[t] = dd - half;
        if (dd < half) river[t] = Math.max(river[t]!, dd < half - 1.2 && half >= 2 ? 2 : 1);
      }
    }
  }
  if (withFords) {
    for (const k of p.fordIndex.find(x0, y0, x1, y1)) {
      const f = p.fords[k]!;
      const ax = Math.max(x0, 0, Math.floor(f.x - f.radius)), bx = Math.min(x1, cols - 1, Math.floor(f.x + f.radius));
      const ay = Math.max(y0, 0, Math.floor(f.y - f.radius)), by = Math.min(y1, rows - 1, Math.floor(f.y + f.radius));
      for (let ty = ay; ty <= by; ty++) {
        for (let tx = ax; tx <= bx; tx++) {
          const t = (ty - y0) * w + (tx - x0);
          if (river[t] === 2 && (tx + 0.5 - f.x) * (tx + 0.5 - f.x) + (ty + 0.5 - f.y) * (ty + 0.5 - f.y) <= f.radius * f.radius) river[t] = 1;
        }
      }
    }
  }
  return { river, riverDist };
}

const onDeck = (p: WorldPlan, tx: number, ty: number) => p.bridges.some((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);

/** Tiles from the edge of the nearest town clearing (negative inside), or Infinity with none. */
function townGap(towns: readonly TownSpot[], cx: number, cy: number): number {
  let best = Infinity;
  for (const t of towns) {
    const dc = Math.sqrt((cx - t.x) * (cx - t.x) + (cy - t.y) * (cy - t.y));
    best = Math.min(best, dc - t.radiusTiles);
    // Lots and roads only reach so far: past that the clearing's own distance is the nearest.
    if (t.reachTiles !== undefined && dc - t.reachTiles > best) continue;
    for (const l of t.lots ?? []) best = Math.min(best, Math.sqrt((cx - l.x) * (cx - l.x) + (cy - l.y) * (cy - l.y)) - l.radius);
    if (t.yard) best = Math.min(best, Math.sqrt((cx - t.yard.x) * (cx - t.yard.x) + (cy - t.yard.y) * (cy - t.yard.y)) - t.yard.radius);
    for (const r of t.roads ?? []) for (let k = 1; k < r.length; k++) best = Math.min(best, segDist(cx, cy, r[k - 1]!, r[k]!) - ROAD_HALF);
  }
  return best;
}

/** River stamps beside the track come after every crossing, so no bridge deck counts them. */
const BESIDE_TAG = 1e9;

/**
 * Rivers that run beside the track for most of a stretch (G10a, the river valley): a band of water
 * `riverBesideGapTiles` out on one side, crossable at fords every `riverBesideFordTiles`, that
 * turns away from the line at both ends. Never closer to the track than its gap allows.
 */
function riversBeside(p: WorldPlan, seed: string, distAt: (q: Vec) => number, stamp: (q: Vec, half: number, tag?: number) => void): void {
  const plan = p.stretchPlan!, { s, xs, ys, tangents, spacing, cols, rows } = p;
  const c = s.line.stretches;
  const addFord = (q: Vec, radius: number) => {
    p.fordIndex.add(p.fords.length, Math.max(0, Math.floor(q.x - radius)), Math.max(0, Math.floor(q.y - radius)), Math.min(cols - 1, Math.floor(q.x + radius)), Math.min(rows - 1, Math.floor(q.y + radius)));
    p.fords.push({ x: q.x, y: q.y, radius });
  };
  const onMap = (q: Vec, half: number) => q.x >= -half && q.y >= -half && q.x <= cols + half && q.y <= rows + half;
  for (const st of plan.list) {
    const r = rng(`${seed}/river-beside/${st.index}`);
    if (r.next() >= st.profile.riverBeside) continue;
    const side = r.next() < 0.5 ? -1 : 1;
    const gap0 = r.range(c.riverBesideGapTiles[0], c.riverBesideGapTiles[1]);
    const half = r.range(c.riverBesideWidthTiles[0], c.riverBesideWidthTiles[1]) / 2;
    const phase = r.range(0, 2 * PI);
    const lo = st.i0 + Math.ceil(40 / spacing), hi = Math.min(st.i1, p.n) - Math.ceil(40 / spacing);
    if ((hi - lo) * spacing < 120) continue;
    const fordRadius = Math.max(s.rivers.fordWidthTiles / 2, half);
    let nextFord = lo * spacing + r.range(c.riverBesideFordTiles[0], c.riverBesideFordTiles[1]) / 2;
    let last: Vec | null = null;
    let ends: { q: Vec; j: number }[] = [];
    // Stamps along the band, filled in where the outside of a bend spreads them apart.
    const put = (q: Vec) => {
      if (last) {
        const dx = q.x - last.x, dy = q.y - last.y, len = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.ceil(len / Math.max(0.5, half * 0.7));
        if (len < 12) for (let k = 1; k < steps; k++) stamp({ x: last.x + (dx * k) / steps, y: last.y + (dy * k) / steps }, half, BESIDE_TAG);
      }
      stamp(q, half, BESIDE_TAG);
      last = q;
    };
    for (let j = lo; j < hi; j++) {
      const d = j * spacing;
      const g = gap0 + 3 * dsin(d / 37 + phase);
      const tg = tangents[j]!;
      const q = { x: xs[j]! - tg.y * g * side, y: ys[j]! + tg.x * g * side };
      if (!onMap(q, half)) { last = null; continue; }
      // On the inside of a bend the band would fold back toward the track: leave a gap there.
      if (distAt(q) < g - 2.5) { last = null; continue; }
      put(q);
      if (!ends.length) ends = [{ q, j }];
      else ends[1] = { q, j };
      if (d >= nextFord) { addFord(q, fordRadius); nextFord = d + r.range(c.riverBesideFordTiles[0], c.riverBesideFordTiles[1]); }
    }
    // Both ends turn away from the line and run off for a while, meandering.
    ends.forEach((e, k) => {
      const tg = tangents[e.j]!, along = k === 0 ? -1 : 1;
      let dx = -tg.y * side * 0.8 + tg.x * along * 0.6, dy = tg.x * side * 0.8 + tg.y * along * 0.6;
      const m0 = Math.sqrt(dx * dx + dy * dy); dx /= m0; dy /= m0;
      const q = { ...e.q };
      last = q;
      let bend = 0;
      const len = r.range(30, 80);
      for (let step = 0; step < len; step++) {
        bend = Math.max(-s.rivers.meander, Math.min(s.rivers.meander, bend + (r.next() - 0.5) * s.rivers.meander));
        const cb = dcos(bend), sb = dsin(bend);
        [dx, dy] = [dx * cb - dy * sb, dx * sb + dy * cb];
        const next = { x: q.x + dx, y: q.y + dy };
        if (!onMap(next, half) || distAt(next) < s.rivers.trackGapTiles + half) break;
        q.x = next.x; q.y = next.y;
        stamp({ ...q }, half, BESIDE_TAG);
      }
    });
  }
}

/** Lay out the world round a track: see the file comment. Same seed, settings and track, same plan. */
/** How far a town may move along the track from its slot when the slot itself is wet. */
const TOWN_SLOT_SHIFT_TILES = 60;

/** Where the towns of an open line go along the track (distances, ascending), before anything else is planned. */
function pickTownSlots(seed: string, c: MapGenSettings['line']['towns'], xs: ArrayLike<number>, spacing: number, cols: number): number[] {
  const n = xs.length, r = rng(`${seed}/town-slots`);
  const inMap = (i: number) => xs[i]! >= 40 && xs[i]! < cols - 40;
  const count = r.int(c.count[0], c.count[1]);
  const slots: number[] = [];
  for (let attempt = 0; attempt < 40 && slots.length < count; attempt++) {
    const i = Math.round(r.range(c.along[0], c.along[1]) * (n - 1));
    if (!inMap(i) || slots.some((d) => Math.abs(d - i * spacing) < c.minGapTiles)) continue;
    slots.push(i * spacing);
  }
  return slots.sort((a, b) => a - b);
}

export function planWorld(seed: string, s: MapGenSettings, o: WorldOpts): WorldPlan {
  const { cols, rows, track, closed } = o;
  const salt = (what: string) => hashString(`${seed}/${what}`) & 0xfffff;
  const { route } = track;
  const xs = route.samples.x, ys = route.samples.y;
  const tangents = track.tangents;
  const n = xs.length;
  const L = route.length;
  const spacing = route.spacing;
  const band = Math.ceil(Math.max(
    s.corridor.laneTiles, s.lakes.trackGapTiles, s.rivers.trackGapTiles + s.rivers.widthTiles[1],
    s.hills.trackGapTiles + s.hills.maxLevel * s.hills.tilesPerLevel, s.spawnDistanceTiles,
  )) + 2;
  const sampleIndex = new CellIndex(SAMPLE_CELL);
  for (let i = 0; i < n; i++) sampleIndex.add(i, Math.floor(xs[i]!), Math.floor(ys[i]!), Math.floor(xs[i]!), Math.floor(ys[i]!));

  // With stretches that lead into towns (townApproach), the towns' places along the track are picked
  // first so the stretches can be cut there; the towns go in those places further down.
  const townSlots = !closed && o.towns && o.stretches?.enabled && o.stretches.townApproach.profile
    ? pickTownSlots(seed, o.towns, xs, spacing, cols) : null;
  const p: WorldPlan = {
    seed, s, cols, rows, closed, xs, ys, tangents, n, spacing, band, sampleIndex,
    stretches: [], stretchOf: new Int32Array(n).fill(-1),
    stamps: { x: [], y: [], half: [], tag: [] }, stampIndex: new CellIndex(STAMP_CELL),
    fords: [], fordIndex: new CellIndex(STAMP_CELL),
    bridges: [], towns: [],
    puts: { x: [], y: [], minD: [] }, putIndex: new CellIndex(PUT_CELL),
    spawnClear: new Set(), playerSpawn: { x: 0, y: 0 }, livery: null,
    stretchPlan: !closed && o.stretches?.enabled ? planStretches(seed, o.stretches, xs, spacing, townSlots ?? []) : null,
    salts: {
      mud: salt('mud'), rocks: salt('rocks'), forest: salt('forest'), lakes: salt('lakes'), hills: salt('hills'), strips: salt('strips'),
      mesas: salt('mesas'), mesaTops: salt('mesa-tops'), scenery: salt('scenery'), ground: salt('ground'),
    },
  };
  const { stretches, stretchOf } = p;

  /** Distance from a tile's centre to the track, as the whole-map pass finds it (Infinity beyond the band or off the map). */
  const distAt = (q: Vec) => {
    const x = Math.floor(q.x), y = Math.floor(q.y);
    if (x < 0 || y < 0 || x >= cols || y >= rows) return Infinity;
    const { d2, near } = nearestIn(p, x, y, 1, 1);
    return near[0]! < 0 ? Infinity : Math.sqrt(d2[0]!);
  };
  const riverDistAt = (x: number, y: number) => riversIn(p, x, y, 1, 1, Infinity, false).riverDist[0]!;

  // Stretches: each keeps its obstacles on one side (or has none), with both sides open between.
  // Some lay a strip of mud or a broken line of rocks along their obstacle side, as on the extra maps.
  {
    const r = rng(`${seed}/corridor`);
    const c = s.corridor;
    const gap = c.switchGapTiles;
    let pos = gap / 2;
    while (pos < L - gap) {
      const len = r.range(c.stretchTiles[0], c.stretchTiles[1]);
      const side = r.next() < c.bothOpenChance ? 0 : r.next() < 0.5 ? -1 : 1;
      const roll = r.next();
      const strip = side === 0 || roll >= c.stripChance ? null : r.next() < 0.5 ? Z.slow : Z.blocked;
      const inner = c.carClearTiles + r.range(0, 1.5);
      stretches.push({ side, strip, inner, outer: inner + r.range(c.stripWidthTiles[0], c.stripWidthTiles[1]) });
      const end = Math.min(pos + len, L - gap / 2);
      for (let i = Math.ceil(pos / spacing); i < n && i * spacing < end; i++) stretchOf[i] = stretches.length - 1;
      pos = end + gap;
    }
  }
  const sDist = closed ? (a: number, b: number) => { const d = Math.abs(a - b) % L; return Math.min(d, L - d); } : (a: number, b: number) => Math.abs(a - b);
  /** Sample `j` on a loop wraps; on an open line it is -1 past either end. */
  const wrapIdx = (j: number) => (closed ? ((j % n) + n) % n : j < 0 || j >= n ? -1 : j);
  /** A loop's samples are all on the map; a line's run off both ends, so picks keep 40 tiles in. */
  const inMap = (i: number) => closed || (xs[i]! >= 40 && xs[i]! < cols - 40);

  // Rivers: each crosses the track once, square to it where the track runs along x or y, on a bridge.
  {
    const r = rng(`${seed}/rivers`);
    const crossings: number[] = [];
    const reachOf = (half: number) => half + s.hills.maxLevel * s.hills.tilesPerLevel + 1;
    const stamp = (q: Vec, half: number, tag = crossings.length - 1) => {
      const k = p.stamps.x.length, reach = reachOf(half);
      p.stamps.x.push(q.x); p.stamps.y.push(q.y); p.stamps.half.push(half); p.stamps.tag.push(tag);
      p.stampIndex.add(k, Math.max(0, Math.floor(q.x - reach)), Math.max(0, Math.floor(q.y - reach)), Math.min(cols - 1, Math.floor(q.x + reach)), Math.min(rows - 1, Math.floor(q.y + reach)));
    };
    // One pass over the whole track, or with stretches one per stretch with its own count.
    const jobs = p.stretchPlan
      ? p.stretchPlan.list.map((st) => ({ lo: st.i0, hi: st.i1 - 1, count: () => st.profile.rivers, attempts: 60 }))
      : [{ lo: 0, hi: n - 1, count: () => s.rivers.count, attempts: 60 * Math.max(1, Math.ceil(o.trackScale)) }];
    for (const job of jobs) {
    const [cMin, cMax] = job.count();
    const count = crossings.length + r.int(cMin, cMax);
    for (let attempt = 0; attempt < job.attempts && crossings.length < count; attempt++) {
      const i = r.int(job.lo, job.hi);
      if (!inMap(i)) continue;
      const tg = tangents[i]!;
      const alongX = Math.abs(tg.x) >= 0.97, alongY = Math.abs(tg.y) >= 0.97;
      if (!alongX && !alongY) continue;
      if (crossings.some((c) => sDist(c * spacing, i * spacing) < s.rivers.spacingTiles)) continue;
      crossings.push(i);
      const half = r.range(s.rivers.widthTiles[0], s.rivers.widthTiles[1]) / 2;
      const c = { x: xs[i]!, y: ys[i]! };
      for (const dir of [1, -1]) {
        let heading = alongX ? (dir > 0 ? PI / 2 : -PI / 2) : dir > 0 ? 0 : PI;
        let bend = 0;
        const q = { ...c };
        const len = r.range(s.rivers.lengthTiles[0], s.rivers.lengthTiles[1]);
        let k = 0, ended = false, nextFord = r.range(s.rivers.fordSpacingTiles[0], s.rivers.fordSpacingTiles[1]);
        stamp(q, half);
        for (; k < len; k++) {
          if (k >= nextFord) {
            const f = { x: q.x, y: q.y, radius: Math.max(s.rivers.fordWidthTiles / 2, half) };
            p.fordIndex.add(p.fords.length, Math.max(0, Math.floor(f.x - f.radius)), Math.max(0, Math.floor(f.y - f.radius)), Math.min(cols - 1, Math.floor(f.x + f.radius)), Math.min(rows - 1, Math.floor(f.y + f.radius)));
            p.fords.push(f);
            nextFord = k + r.range(s.rivers.fordSpacingTiles[0], s.rivers.fordSpacingTiles[1]);
          }
          if (k > s.rivers.straightTiles) {
            bend += (r.next() - 0.5) * s.rivers.meander;
            bend = Math.max(-s.rivers.meander, Math.min(s.rivers.meander, bend));
            heading += bend;
          }
          const next = { x: q.x + dcos(heading), y: q.y + dsin(heading) };
          if (next.x < -half || next.y < -half || next.x > cols + half || next.y > rows + half) { ended = true; break; }
          if (k > s.rivers.straightTiles && distAt(next) < s.rivers.trackGapTiles + half) { ended = true; break; }
          q.x = next.x; q.y = next.y;
          stamp(q, half);
        }
        // A river that runs its length inland ends in a pond, kept clear of the track.
        if (!ended) {
          const room = distAt(q) - s.rivers.trackGapTiles;
          const radius = Math.min(r.range(half * 2, half * 4), room);
          if (radius > half) {
            for (let a = -radius + half; a <= radius - half; a += 1) {
              for (let b = -radius + half; b <= radius - half; b += 1) {
                if (a * a + b * b <= (radius - half) * (radius - half)) stamp({ x: q.x + a, y: q.y + b }, half);
              }
            }
          }
        }
      }
      // The deck: every river tile under the cars near this crossing, as a rectangle painted open.
      // Only tiles within carClearTiles of a sample within 30 tiles along can count, so look there.
      const reachSamples = Math.ceil(30 / spacing) + 1;
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (let k = -reachSamples; k <= reachSamples; k++) {
        const j = wrapIdx(i + k);
        if (j < 0) continue;
        bx0 = Math.min(bx0, xs[j]!); bx1 = Math.max(bx1, xs[j]!); by0 = Math.min(by0, ys[j]!); by1 = Math.max(by1, ys[j]!);
      }
      const cc = s.corridor.carClearTiles;
      const wx0 = Math.max(0, Math.floor(bx0 - cc - 1)), wy0 = Math.max(0, Math.floor(by0 - cc - 1));
      const wx1 = Math.min(cols - 1, Math.floor(bx1 + cc + 1)), wy1 = Math.min(rows - 1, Math.floor(by1 + cc + 1));
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      if (wx0 <= wx1 && wy0 <= wy1) {
        const w = wx1 - wx0 + 1, h = wy1 - wy0 + 1;
        const { d2, near } = nearestIn(p, wx0, wy0, w, h);
        const { river } = riversIn(p, wx0, wy0, w, h, crossings.length - 1, false);
        for (let t = 0; t < w * h; t++) {
          if (!river[t] || near[t]! < 0 || d2[t]! >= cc * cc) continue;
          if (sDist(near[t]! * spacing, i * spacing) > 30) continue;
          const x = wx0 + (t % w), y = wy0 + Math.floor(t / w);
          minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
      }
      if (minX === Infinity) continue;
      if (alongX) { minX -= 1; maxX += 1; } else { minY -= 1; maxY += 1; }
      p.bridges.push({ x: minX, y: minY, w: maxX + 1 - minX, h: maxY + 1 - minY, along: alongX ? 'x' : 'y' });
      // No mud or rocks either side near a bridge: the lanes there are the river.
      for (let j = 0; j < n; j++) if (sDist(j * spacing, i * spacing) < half + 16) stretchOf[j] = -1;
    }
    }
    if (p.stretchPlan) riversBeside(p, seed, distAt, stamp);
  }

  // Town spots (open line only): a flat clearing beside the track, clear of rivers, with both lanes
  // open past it. Hills ramp down to the clearing and nothing grows in it.
  const towns = p.towns;
  /** Set with the towns: put the livery yard by the town nearest a point (the spawn). */
  let placeYard: ((near: Vec) => void) | null = null;
  if (o.towns) {
    const c = o.towns, r = rng(`${seed}/towns`);
    const reach = c.gapTiles + c.clearingRadiusTiles;
    /** Whether any river or bridge deck is within `span` tiles (a square) of (x, y). */
    const wetNear = (x: number, y: number, span: number): boolean => {
      const wx0 = Math.max(0, Math.floor(x - span)), wy0 = Math.max(0, Math.floor(y - span));
      const wx1 = Math.min(cols - 1, Math.floor(x + span)), wy1 = Math.min(rows - 1, Math.floor(y + span));
      if (wx0 > wx1 || wy0 > wy1) return false;
      const w = wx1 - wx0 + 1;
      const { river } = riversIn(p, wx0, wy0, w, wy1 - wy0 + 1);
      for (let dy = -span; dy <= span; dy++) {
        for (let dx = -span; dx <= span; dx++) {
          const tx = Math.floor(x + dx), ty = Math.floor(y + dy);
          if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) continue;
          if (river[(ty - wy0) * w + (tx - wx0)] || onDeck(p, tx, ty)) return true;
        }
      }
      return false;
    };
    /** Put a town at sample i if one side is clear of rivers and on the map; false when neither is. */
    const trySpot = (i: number): boolean => {
      const first: 1 | -1 = r.next() < 0.5 ? -1 : 1;
      for (const side of [first, first === 1 ? -1 : 1] as const) {
        const tg = tangents[i]!;
        const x = xs[i]! - tg.y * reach * side, y = ys[i]! + tg.x * reach * side;
        if (y < c.clearingRadiusTiles + s.edgeTiles + 2 || y > rows - c.clearingRadiusTiles - s.edgeTiles - 2) continue;
        // Clear of every river and bridge, with room to spare.
        if (wetNear(x, y, c.clearingRadiusTiles + 4)) continue;
        towns.push({ id: `town${towns.length + 1}`, route: route.id, d: r4(i * spacing), x: r4(x), y: r4(y), side, radiusTiles: c.clearingRadiusTiles });
        // Both lanes open along the station.
        for (let j = 0; j < n; j++) if (Math.abs(j - i) * spacing < reach + 30) stretchOf[j] = -1;
        return true;
      }
      return false;
    };
    if (townSlots) {
      // The stretches were cut at these spots (townApproach); a town that can't sit right there
      // moves a little either way along the track.
      const steps = Math.ceil(TOWN_SLOT_SHIFT_TILES / spacing);
      for (const d of townSlots) {
        const i0 = Math.round(d / spacing);
        for (let k = 0; k <= 2 * steps; k++) {
          const i = i0 + (k % 2 ? (k + 1) / 2 : -k / 2);
          if (i >= 0 && i < n && inMap(i) && trySpot(i)) break;
        }
      }
    } else {
      const count = r.int(c.count[0], c.count[1]);
      for (let attempt = 0; attempt < 40 && towns.length < count; attempt++) {
        const i = Math.round(r.range(c.along[0], c.along[1]) * (n - 1));
        if (!inMap(i) || towns.some((t) => Math.abs(t.d - i * spacing) < c.minGapTiles)) continue;
        trySpot(i);
      }
    }
    towns.sort((a, b) => a.d - b.d);
    towns.forEach((t, k) => { t.id = `town${k + 1}`; });
    // Outskirts (Devlin, PR #92): flat lots for a shack or a corral along the track near each town,
    // from each town's own stream so they never move anything else's.
    const os = c.outskirts;
    if (os) {
      for (const t of towns) {
        const ro = rng(`${seed}/outskirts/${t.d}`);
        const want = ro.int(os.lots[0], os.lots[1]), R = os.lotRadiusTiles;
        const lots: NonNullable<TownSpot['lots']> = [];
        for (let attempt = 0; attempt < want * 8 && lots.length < want; attempt++) {
          const along = ro.range(os.alongTiles[0], os.alongTiles[1]);
          const side: 1 | -1 = ro.next() < os.farSideShare ? (t.side === 1 ? -1 : 1) : t.side;
          const out = ro.range(os.outTiles[0], os.outTiles[1]);
          // Clear of the town's own clearing on its side of the track.
          if (side === t.side && Math.abs(along) < t.radiusTiles + R + 3) continue;
          const i = Math.round((t.d + along) / spacing);
          if (i < 0 || i >= n || !inMap(i)) continue;
          const tg = tangents[i]!, at = c.gapTiles + R + out;
          const x = xs[i]! - tg.y * at * side, y = ys[i]! + tg.x * at * side;
          if (y < R + s.edgeTiles + 2 || y > rows - R - s.edgeTiles - 2) continue;
          // Clear of the other lots, other towns, and every river and bridge.
          if (lots.some((l) => (l.x - x) * (l.x - x) + (l.y - y) * (l.y - y) < (2 * R + 3) * (2 * R + 3))) continue;
          if (towns.some((o) => o !== t && (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < (o.radiusTiles + R + 20) * (o.radiusTiles + R + 20))) continue;
          // Not over the track anywhere near it (a bend could bring it back).
          let onTrack = false;
          for (let j = Math.max(0, i - Math.ceil(60 / spacing)); j < Math.min(n, i + Math.ceil(60 / spacing)) && !onTrack; j++) {
            if ((xs[j]! - x) * (xs[j]! - x) + (ys[j]! - y) * (ys[j]! - y) < (R + c.gapTiles - 1) * (R + c.gapTiles - 1)) onTrack = true;
          }
          if (onTrack || wetNear(x, y, R + 3)) continue;
          lots.push({ x: r4(x), y: r4(y), radius: R, along: r4(along), side });
        }
        if (lots.length) t.lots = lots.sort((a, b) => a.along - b.along);
        // Roads (Devlin, PR #92, round 4): roads run beside things, never through them. On each side
        // of the track and each end of the town, a lane follows the track `ROAD_LANE_TILES` out
        // (between the cars and the lots), from the farthest lot in toward the town; each lot gets a
        // short spur from that lane to the edge of its buildings. On the town's side the lane turns
        // out just past the clearing and into the end of the main street; a road to lots across the
        // track crosses the line there too, so every road joins the street. The lane is built from the town outward, so water cuts off only
        // what lies beyond it.
        const roads: { x: number; y: number }[][] = [];
        const at = (along: number, out: number, side: 1 | -1) => {
          const i = Math.max(0, Math.min(n - 1, Math.round((t.d + along) / spacing))), tg = tangents[i]!;
          return { x: xs[i]! - tg.y * out * side, y: ys[i]! + tg.x * out * side };
        };
        const dry = (a: { x: number; y: number }, b: { x: number; y: number }) => {
          const steps = Math.max(1, Math.ceil(Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)) / 2));
          for (let k = 0; k <= steps; k++) if (wetNear(a.x + ((b.x - a.x) * k) / steps, a.y + ((b.y - a.y) * k) / steps, 1)) return false;
          return true;
        };
        const lane = ROAD_LANE_TILES, other = t.side === 1 ? -1 : 1;
        for (const side of [t.side, other] as const) {
          for (const dir of [-1, 1] as const) {
            const group = lots.filter((l) => l.side === side && Math.sign(l.along) === dir);
            if (!group.length) continue;
            const far = Math.max(...group.map((l) => Math.abs(l.along)));
            // Every road starts in the town's main street, at its end, and leaves the clearing just
            // past its edge; a road to lots across the track crosses the line there.
            const start = t.radiusTiles + 1, street = c.gapTiles + t.radiusTiles;
            const road: { x: number; y: number }[] = [at(dir * (t.radiusTiles - 3), street, t.side), at(dir * start, street, t.side)];
            if (side !== t.side) road.push(at(dir * start, lane, t.side));
            let reached = start - 1;
            for (let a = start; ; a = Math.min(far, a + ROAD_STEP_TILES)) {
              const q = at(dir * a, lane, side);
              if (!dry(road[road.length - 1]!, q)) break;
              road.push(q);
              reached = a;
              if (a >= far) break;
            }
            if (reached < start) continue;
            roads.push(road.map((q) => ({ x: r4(q.x), y: r4(q.y) })));
            // Across the track lots can sit opposite the town too: a branch runs back along the lane
            // toward them from where the road crossed.
            const near = Math.min(...group.map((l) => Math.abs(l.along)));
            let back = start;
            if (near < start) {
              const branch = [at(dir * start, lane, side)];
              for (let a = start - ROAD_STEP_TILES; ; a = Math.max(near, a - ROAD_STEP_TILES)) {
                const q = at(dir * a, lane, side);
                if (!dry(branch[branch.length - 1]!, q)) break;
                branch.push(q);
                back = a;
                if (a <= near) break;
              }
              if (branch.length >= 2) roads.push(branch.map((q) => ({ x: r4(q.x), y: r4(q.y) })));
            }
            // Spurs: from the lane to just short of the lot's buildings.
            for (const l of group) {
              if (Math.abs(l.along) > reached || Math.abs(l.along) < back) continue;
              const from = at(l.along, lane, side), dx = from.x - l.x, dy = from.y - l.y, dl = Math.sqrt(dx * dx + dy * dy) || 1;
              const to = { x: l.x + (dx / dl) * ROAD_LOT_EDGE_TILES, y: l.y + (dy / dl) * ROAD_LOT_EDGE_TILES };
              if (dl > ROAD_LOT_EDGE_TILES + 0.5 && dry(from, to)) roads.push([from, to].map((q) => ({ x: r4(q.x), y: r4(q.y) })));
            }
          }
        }
        if (roads.length) t.roads = roads;
        let reach = t.radiusTiles;
        for (const l of lots) reach = Math.max(reach, Math.sqrt((l.x - t.x) * (l.x - t.x) + (l.y - t.y) * (l.y - t.y)) + l.radius);
        for (const r of roads) for (const q of r) reach = Math.max(reach, Math.sqrt((q.x - t.x) * (q.x - t.x) + (q.y - t.y) * (q.y - t.y)) + ROAD_HALF);
        t.reachTiles = reach;
      }
    }
    // The livery yard (Devlin, 2026-12-20: a larger yard, and spawn near a town): a cleared disc big
    // enough for a square corral and the stable behind it, beside the town nearest the spawn. Past the
    // town first (trains leaving it pass you with the next town far off), then before it; on the
    // town's side of the track first. Clear of the clearing, the lots, the roads, the track and water.
    const lv = c.livery;
    if (lv) placeYard = (near: Vec) => {
      const half = lv.halfTiles;
      // The disc holds the corral (half + 1 each way) and the stable's ground behind it (-y).
      const ex = half + 1, ey = half + (LIVERY_STABLE_DEPTH + 1) / 2, R = Math.ceil(Math.sqrt(ex * ex + ey * ey));
      const order = towns.filter((t) => t.radiusTiles > 0).sort((a, b) => (a.x - near.x) * (a.x - near.x) + (a.y - near.y) * (a.y - near.y) - (b.x - near.x) * (b.x - near.x) - (b.y - near.y) * (b.y - near.y));
      for (const t of order) {
        const alongs: number[] = [];
        for (let a = t.radiusTiles + R + 6; a <= 200; a += 6) alongs.push(a);
        for (let a = -(t.radiusTiles + R + 6); a >= -120; a -= 6) alongs.push(a);
        for (const along of alongs) {
          for (const side of [t.side, t.side === 1 ? -1 : 1] as const) {
            const i = Math.round((t.d + along) / spacing);
            if (i < 0 || i >= n || !inMap(i)) continue;
            const tg = tangents[i]!, out = c.gapTiles + R + 2;
            const x = xs[i]! - tg.y * out * side, y = ys[i]! + tg.x * out * side;
            if (y < R + s.edgeTiles + 2 || y > rows - R - s.edgeTiles - 2 || x < R + 2 || x > cols - R - 2) continue;
            if (towns.some((o) => (o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < (o.radiusTiles + R + 6) * (o.radiusTiles + R + 6))) continue;
            if (towns.some((o) => (o.lots ?? []).some((l) => (l.x - x) * (l.x - x) + (l.y - y) * (l.y - y) < (l.radius + R + 4) * (l.radius + R + 4)))) continue;
            if (towns.some((o) => (o.roads ?? []).some((r) => r.some((q, k) => k > 0 && segDist(x, y, r[k - 1]!, q) < R + ROAD_HALF + 1)))) continue;
            let onTrack = false;
            for (let j = Math.max(0, i - Math.ceil(80 / spacing)); j < Math.min(n, i + Math.ceil(80 / spacing)) && !onTrack; j++) {
              if ((xs[j]! - x) * (xs[j]! - x) + (ys[j]! - y) * (ys[j]! - y) < (R + c.gapTiles) * (R + c.gapTiles)) onTrack = true;
            }
            if (onTrack || wetNear(x, y, R + 3)) continue;
            t.yard = { x: r4(x), y: r4(y), radius: R };
            // The corral's middle: the disc's, moved forward (+y) so the corral and the stable's ground
            // behind it sit evenly in the disc. Its gate is in the side facing the town (never the back,
            // where the stable is), and a road runs from the gate into town, so there is always a way
            // out to the street and the track.
            const cy = y + (LIVERY_STABLE_DEPTH - 1) / 2;
            const tx = t.x - x, ty = t.y - cy;
            const gate = ty > Math.abs(tx) ? 'y+' : tx >= 0 ? 'x+' : 'x-';
            const [gx, gy] = gate === 'y+' ? [0, 1] : gate === 'x+' ? [1, 0] : [-1, 0];
            const from = { x: x + gx * (half + 1), y: cy + gy * (half + 1) };
            const fx = t.x - from.x, fy = t.y - from.y, fl = Math.sqrt(fx * fx + fy * fy);
            (t.roads ??= []).push([
              { x: r4(from.x), y: r4(from.y) },
              { x: r4(t.x - (fx / fl) * (t.radiusTiles - 2)), y: r4(t.y - (fy / fl) * (t.radiusTiles - 2)) },
            ]);
            p.livery = { x: r4(x), y: r4(cy), half, town: t.id, gate };
            t.reachTiles = Math.max(t.reachTiles ?? t.radiusTiles, Math.sqrt((x - t.x) * (x - t.x) + (y - t.y) * (y - t.y)) + R);
            return;
          }
        }
      }
    };
  }

  // Long mesas, stamped as shapes on top of the noise clumps: free-standing ridges, ridges that run
  // beside the track, and cuts where the track runs through a long mesa between two cliff walls.
  // Each stamp is kept; a window marks the tiles it covers that pass the tests in `put`.
  {
    const m = s.mesas, r = rng(`${seed}/mesas`);
    const put = (x: number, y: number, minD: number) => {
      const tx = Math.floor(x), ty = Math.floor(y);
      if (tx + 1 < 0 || ty + 1 < 0 || tx >= cols || ty >= rows) return;
      p.putIndex.add(p.puts.x.length, tx, ty, tx + 1, ty + 1);
      p.puts.x.push(x); p.puts.y.push(y); p.puts.minD.push(minD);
    };
    /** A band beside the track from sample `i` for `len` tiles, `gap` to `gap + width` out on `side`, rounded at the ends. */
    const alongTrack = (i: number, len: number, side: number, gap: number, width: number) => {
      const steps = Math.floor(len / spacing);
      for (let k = 0; k <= steps; k++) {
        const j = wrapIdx(i + k), u = (2 * k) / steps - 1;
        if (j < 0) break;
        const w = width * Math.sqrt(Math.max(0, 1 - u * u * u * u));
        const tg = tangents[j]!;
        for (let off = gap; off <= gap + w; off += 0.5) put(xs[j]! - tg.y * off * side, ys[j]! + tg.x * off * side, gap - 0.5);
      }
    };
    // Cuts: the track runs through a long mesa, cliffs both sides just outside the riding lanes.
    const plan = p.stretchPlan;
    const used: number[] = [];
    const cutJobs = plan
      ? plan.list.map((st) => ({ lo: st.i0, hi: st.i1 - 1, count: () => st.profile.cuts, attempts: 40 }))
      : [{ lo: 0, hi: n - 1, count: () => m.cuts, attempts: 40 * Math.max(1, Math.ceil(o.trackScale)) }];
    for (const job of cutJobs) {
    const [cMin, cMax] = job.count();
    const cuts = used.length + r.int(cMin, cMax);
    for (let attempt = 0; attempt < job.attempts && used.length < cuts; attempt++) {
      const i = r.int(job.lo, job.hi);
      const len = r.range(m.cutLengthTiles[0], m.cutLengthTiles[1]);
      const mid = i * spacing + len / 2;
      if (used.some((u) => sDist(u, mid) < len + 40)) continue;
      // Not across a river or a town: every sample in the cut must be well clear of water and on the map.
      let wet = false;
      for (let k = 0; k * spacing <= len && !wet; k++) {
        const j = wrapIdx(i + k);
        if (j < 0 || !inMap(j)) { wet = true; break; }
        if (riverDistAt(Math.floor(xs[j]!), Math.floor(ys[j]!)) < 12 || townGap(towns, xs[j]!, ys[j]!) < 30) wet = true;
      }
      if (wet) continue;
      used.push(mid);
      for (const side of [-1, 1]) alongTrack(i, len, side, m.cutGapTiles, r.range(m.cutDepthTiles[0], m.cutDepthTiles[1]));
      // Both lanes open through the cut: no mud bank or rock line inside it.
      for (let k = -Math.ceil(10 / spacing); k * spacing <= len + 10; k++) { const j = wrapIdx(i + k); if (j >= 0) stretchOf[j] = -1; }
    }
    }
    // Ridges that run beside the track, further out.
    for (const job of plan ? plan.list.map((st) => ({ lo: st.i0, hi: st.i1 - 1, count: st.profile.besideTrack })) : [{ lo: 0, hi: n - 1, count: m.besideTrack }]) {
    const beside = r.int(job.count[0], job.count[1]);
    for (let k = 0; k < beside; k++) {
      alongTrack(r.int(job.lo, job.hi), r.range(m.ridgeLengthTiles[0], m.ridgeLengthTiles[1]), r.next() < 0.5 ? -1 : 1,
        r.range(m.besideGapTiles[0], m.besideGapTiles[1]), r.range(m.ridgeWidthTiles[0], m.ridgeWidthTiles[1]));
    }
    }
    // Free-standing ridges: a gently bending line of rock anywhere clear of the track (with
    // stretches, starting in the stretch's stretch of map).
    for (const job of plan ? plan.list.map((st) => ({ x0: Math.max(0, st.x0), x1: Math.min(cols, st.x1), count: st.profile.ridges })) : [{ x0: 0, x1: cols, count: m.ridges }]) {
    const ridges = r.int(job.count[0], job.count[1]);
    for (let k = 0; k < ridges; k++) {
      let x = r.range(job.x0, job.x1), y = r.range(0, rows), heading = r.next() * 2 * PI, bend = 0;
      const len = r.range(m.ridgeLengthTiles[0], m.ridgeLengthTiles[1]), half = r.range(m.ridgeWidthTiles[0], m.ridgeWidthTiles[1]) / 2;
      for (let step = 0; step < len; step++) {
        const u = (2 * step) / len - 1, w = half * Math.sqrt(Math.max(0, 1 - u * u * u * u));
        for (let a = -w; a <= w; a += 0.5) put(x - dsin(heading) * a, y + dcos(heading) * a, m.trackGapTiles);
        bend = Math.max(-0.03, Math.min(0.03, bend + (r.next() - 0.5) * 0.02));
        heading += bend;
        x += dcos(heading); y += dsin(heading);
      }
    }
    }
  }

  // Spawn: on the open side of a stretch, spawnDistanceTiles out, with a clear path to the track.
  const spawn = (() => {
    const r = rng(`${seed}/spawn`);
    const pathTiles = (i: number, side: number) => {
      const tg = tangents[i]!;
      const out: [number, number][] = [];
      for (let k = 0; k <= s.spawnDistanceTiles; k += 0.5) {
        for (const w of [-1, 0, 1]) {
          const px = xs[i]! - tg.y * k * side + tg.x * w, py = ys[i]! + tg.x * k * side + tg.y * w;
          out.push([Math.floor(px), Math.floor(py)]);
        }
      }
      return out;
    };
    const allOpen = (tiles: [number, number][]) => {
      if (tiles.some(([x, y]) => x < 0 || y < 0 || x >= cols || y >= rows)) return false;
      const x0 = Math.min(...tiles.map((q) => q[0])), x1 = Math.max(...tiles.map((q) => q[0]));
      const y0 = Math.min(...tiles.map((q) => q[1])), y1 = Math.max(...tiles.map((q) => q[1]));
      const win = buildWindow(p, x0, y0, x1 - x0 + 1, y1 - y0 + 1, { spawnClear: false, scenery: false });
      return tiles.every(([x, y]) => win.zones[(y - y0) * win.w + (x - x0)] === Z.open);
    };
    let first: { i: number; side: number } | null = null;
    const [lo, hi] = o.spawnAlong ? [Math.round(o.spawnAlong[0] * (n - 1)), Math.round(o.spawnAlong[1] * (n - 1))] : [0, n - 1];
    for (let attempt = 0; attempt < 40; attempt++) {
      const i = r.int(lo, hi);
      const st = stretchOf[i]! < 0 ? null : stretches[stretchOf[i]!]!;
      const side = !st || st.side === 0 ? (r.next() < 0.5 ? -1 : 1) : -st.side;
      first ??= { i, side };
      if (allOpen(pathTiles(i, side))) return { i, side };
    }
    // Clear a three-tile path from the first pick instead.
    p.spawnClear = new Set(pathTiles(first!.i, first!.side).filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows).map(([x, y]) => y * cols + x));
    return first!;
  })();
  const tg = tangents[spawn.i]!;
  p.playerSpawn = {
    x: r4(Math.floor(xs[spawn.i]! - tg.y * s.spawnDistanceTiles * spawn.side) + 0.5),
    y: r4(Math.floor(ys[spawn.i]! + tg.x * s.spawnDistanceTiles * spawn.side) + 0.5),
  };
  // With a livery yard the player starts in it instead (generate.ts places the spawn in the corral).
  placeYard?.(p.playerSpawn);
  return p;
}

/**
 * The tiles of the window [x0, x0 + w) x [y0, y0 + h), which must lie on the map: zones, heights
 * and (with `scenery`) the scenery on them. Built from the plan and the tiles' positions alone, so
 * any window gives the same tiles as any other window over them.
 */
export function buildWindow(p: WorldPlan, x0: number, y0: number, w: number, h: number, opts: { spawnClear: boolean; scenery: boolean } = { spawnClear: true, scenery: true }): WorldWindow {
  const { cols, rows, s, closed, xs, ys, tangents, stretches, stretchOf, towns, salts } = p;
  // One tile more all round (inside the map) for the cliff test.
  const ex0 = Math.max(0, x0 - 1), ey0 = Math.max(0, y0 - 1);
  const ex1 = Math.min(cols - 1, x0 + w), ey1 = Math.min(rows - 1, y0 + h);
  const W = ex1 - ex0 + 1, H = ey1 - ey0 + 1, N = W * H;
  const { d2, near } = nearestIn(p, ex0, ey0, W, H);
  const { river, riverDist } = riversIn(p, ex0, ey0, W, H);
  const dist = (t: number) => (near[t]! < 0 ? Infinity : Math.sqrt(d2[t]!));
  const sideOf = (t: number, x: number, y: number) => {
    const i = near[t]!;
    const tg = tangents[i]!;
    return tg.x * (y + 0.5 - ys[i]!) - tg.y * (x + 0.5 - xs[i]!) >= 0 ? 1 : -1;
  };
  const stretchAt = (t: number): Stretch | null => (near[t]! < 0 || stretchOf[near[t]!]! < 0 ? null : stretches[stretchOf[near[t]!]!]!);
  const deck = new Uint8Array(N);
  for (const b of p.bridges) {
    for (let y = Math.max(ey0, b.y); y < Math.min(ey1 + 1, b.y + b.h); y++) {
      for (let x = Math.max(ex0, b.x); x < Math.min(ex1 + 1, b.x + b.w); x++) deck[(y - ey0) * W + (x - ex0)] = 1;
    }
  }
  const gapAt = (cx: number, cy: number) => (towns.length ? townGap(towns, cx, cy) : Infinity);

  // Mesa stamps over the window.
  const mesaMask = new Uint8Array(N);
  for (const k of p.putIndex.find(ex0 - 1, ey0 - 1, ex1, ey1)) {
    const tx = Math.floor(p.puts.x[k]!), ty = Math.floor(p.puts.y[k]!), minD = p.puts.minD[k]!;
    for (const [ax, ay] of [[tx, ty], [tx + 1, ty], [tx, ty + 1]] as const) {
      if (ax < ex0 || ay < ey0 || ax > ex1 || ay > ey1) continue;
      const t = (ay - ey0) * W + (ax - ex0);
      if (deck[t] || riverDist[t]! <= 3 || dist(t) < minD || gapAt(ax + 0.5, ay + 0.5) < 4) continue;
      mesaMask[t] = 1;
    }
  }

  // Zones and elevation. Each column's noise thresholds: the settings', moved by the line's stretch there.
  const th = columnThresholds(s, p.stretchPlan, ex0, W);
  const zones = new Uint8Array(N);
  const heights = new Uint8Array(N);
  const forest = new Uint8Array(N);
  for (let t = 0; t < N; t++) {
    const x = ex0 + (t % W), y = ey0 + Math.floor(t / W);
    const cx = x + 0.5, cy = y + 0.5;
    const d = dist(t);
    const col = x - ex0;
    const hillsT = th.hills[col]!, lakesT = th.lakes[col]!;
    // Hills: quantised noise, held at 0 near the track and rivers and ramped up a level per few tiles.
    const hn = fbm(cx, cy, s.hills.scaleTiles, salts.hills);
    let level = hn > hillsT ? Math.floor(((hn - hillsT) / (1 - hillsT)) * (s.hills.maxLevel + 1)) : 0;
    level = Math.min(level, s.hills.maxLevel, ELEVATION_MAX);
    // Lakes lie in hollows: no hills where the lake noise is near its threshold.
    const lake = fbm(cx, cy, s.lakes.scaleTiles, salts.lakes);
    if (lake > lakesT - 0.04) level = 0;
    if (d < Infinity) level = Math.min(level, Math.max(0, Math.floor((d - s.hills.trackGapTiles) / s.hills.tilesPerLevel)));
    level = Math.min(level, Math.max(0, Math.floor(riverDist[t]! / s.hills.tilesPerLevel)));
    if (deck[t]) level = 0;
    const toTown = gapAt(cx, cy);
    if (toTown < Infinity) level = Math.min(level, Math.max(0, Math.floor(toTown / s.hills.tilesPerLevel)));
    heights[t] = level;

    // A line enters and leaves through the west and east edges, so only a loop blocks those.
    if ((closed && (x < s.edgeTiles || x >= cols - s.edgeTiles)) || y < s.edgeTiles || y >= rows - s.edgeTiles) { zones[t] = Z.blocked; continue; }
    if (toTown < 0) { zones[t] = Z.open; continue; }
    // Mesas: sandstone plateaus that rise by a cliff all round (drawn by iso/mesa.ts), on rock.
    if ((mesaMask[t] || (fbm(cx, cy, s.mesas.scaleTiles, salts.mesas) > th.mesas[col]! && d > s.mesas.trackGapTiles)) && riverDist[t]! > 3 && lake <= lakesT - 0.04) {
      const [lo, hi] = s.mesas.topLevels;
      heights[t] = Math.min(hi, lo + Math.floor(fbm(cx, cy, 40, salts.mesaTops) * (hi - lo + 1)));
      zones[t] = Z.blocked;
      continue;
    }
    if (deck[t] || d < s.corridor.carClearTiles) { zones[t] = Z.open; continue; }
    if (river[t]) { zones[t] = river[t] === 2 && d >= s.corridor.laneTiles + 1 ? Z.deep : Z.water; continue; }
    const st = stretchAt(t);
    const obstacleSide = st !== null && st.side !== 0 && st.side === sideOf(t, x, y);
    if (d < s.corridor.laneTiles && !obstacleSide) { zones[t] = Z.open; continue; }
    if (obstacleSide && st.strip !== null && d >= st.inner && d < st.outer) {
      // Rocks come as a broken line, mud as a solid bank.
      if (st.strip === Z.slow || fbm(cx, cy, 3, salts.strips) > 0.45) { zones[t] = st.strip; continue; }
    }
    if (lake > lakesT && d > s.lakes.trackGapTiles) {
      zones[t] = lake > th.deep[col]! && d > s.lakes.trackGapTiles + 2 ? Z.deep : Z.water;
      continue;
    }
    if (fbm(cx, cy, s.forest.scaleTiles, salts.forest) > th.forest[col]!) { zones[t] = Z.blocked; forest[t] = 1; continue; }
    if (fbm(cx, cy, s.rocks.scaleTiles, salts.rocks) > th.rocks[col]!) { zones[t] = Z.blocked; continue; }
    zones[t] = fbm(cx, cy, s.mud.scaleTiles, salts.mud) > th.mud[col]! ? Z.slow : Z.open;
  }

  // The window itself: cliffs (the top of a two-level drop is blocked, as build-maps does for Tiled
  // maps), the spawn path, then scenery.
  const out: WorldWindow = { x0, y0, w, h, zones: new Uint8Array(w * h), heights: new Uint8Array(w * h), items: { kind: [], x: [], y: [], size: [], order: [] } };
  const items = out.items;
  const add = (t: number, kind: SceneryKind, x: number, y: number, size: number) => {
    items.kind.push(SCENERY_KINDS.indexOf(kind)); items.x.push(r4(x)); items.y.push(r4(y)); items.size.push(r4(size)); items.order.push(t);
  };
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const t = (y - ey0) * W + (x - ex0), hgt = heights[t]!;
      let zone = zones[t]!, wood = forest[t]!;
      if (hgt >= CLIFF_LEVELS && ((x > 0 && hgt - heights[t - 1]! >= CLIFF_LEVELS) || (x < cols - 1 && hgt - heights[t + 1]! >= CLIFF_LEVELS)
        || (y > 0 && hgt - heights[t - W]! >= CLIFF_LEVELS) || (y < rows - 1 && hgt - heights[t + W]! >= CLIFF_LEVELS))) zone = Z.blocked;
      const g = y * cols + x;
      // Town buildings are solid (Devlin, PR #92): blocked ground, with nothing growing there.
      if (p.townTiles?.has(g)) { zone = Z.blocked; wood = 0; }
      if (opts.spawnClear && p.spawnClear.has(g)) { zone = Z.open; wood = 0; }
      const o = (y - y0) * w + (x - x0);
      out.zones[o] = zone; out.heights[o] = hgt;
      if (!opts.scenery) continue;
      // Scenery (render only): trees on forest tiles, bushes and flowers scattered on open ground.
      if (wood && zone === Z.blocked) {
        if (hash3(g, 0, salts.scenery) >= s.forest.treesPerTile) continue;
        add(g, hash3(g, 1, salts.scenery) < s.forest.pineShare ? 'pine' : 'tree', x + 0.15 + 0.7 * hash3(g, 2, salts.scenery), y + 0.15 + 0.7 * hash3(g, 3, salts.scenery), 0.8 + 0.45 * hash3(g, 4, salts.scenery));
      } else if (zone === Z.open && dist(t) > s.corridor.laneTiles + 1 && !(towns.length && townGap(towns, x + 0.5, y + 0.5) < 2)) {
        const gr = fbm(x + 0.5, y + 0.5, s.ground.scaleTiles, salts.ground) * 2;
        if (hash3(g, 5, salts.scenery) < s.ground.bushesPerTile * gr) add(g, 'bush', x + 0.15 + 0.7 * hash3(g, 6, salts.scenery), y + 0.15 + 0.7 * hash3(g, 7, salts.scenery), 0.8 + 0.45 * hash3(g, 8, salts.scenery));
        else if (hash3(g, 9, salts.scenery) < s.ground.flowersPerTile * gr) add(g, 'flowers', x + 0.15 + 0.7 * hash3(g, 10, salts.scenery), y + 0.15 + 0.7 * hash3(g, 11, salts.scenery), 0.8 + 0.45 * hash3(g, 12, salts.scenery));
      }
    }
  }
  return out;
}
