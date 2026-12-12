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
import type { Horseshoe } from './line';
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
  /** Open line only: set pieces (G10b) when enabled, with the line's horseshoe bends. */
  setPieces?: MapGenSettings['line']['setPieces'] | null;
  horseshoes?: readonly Horseshoe[];
}

export type SetPieceKind = 'horseshoe' | 'grade' | 'canyon' | 'water' | 'trestle' | 'tunnel';

/**
 * A set piece on the line (G10b) over track samples [i0, i1]. A canyon's rim trail runs on `side`
 * (+1 when tangent x (offset) >= 0, as `sideOf` in buildWindow) from `inner` to `outer` out, at
 * `level`, and comes down over `ramp` samples past each end. A horseshoe keeps `trail` open: a
 * straight band `half` wide each side from (ax, ay) to (bx, by) across its foot. A water stop has
 * its `tower` (trains halt with the engine at sample `stop`) in a clearing `clearing` round it; a
 * trestle crosses its `gorge`; a tunnel's mesa reaches `outer` out each side, with a trail round it on `side` that starts `ramp` samples before it.
 */
export interface SetPiece {
  kind: SetPieceKind; name: string; i0: number; i1: number;
  side: 1 | -1; inner: number; outer: number; level: number; ramp: number; wall: [number, number];
  trail: { ax: number; ay: number; bx: number; by: number; half: number } | null;
  tower: Vec | null; stop: number; clearing: number;
  gorge: Gorge | null;
}

/**
 * A trestle's gorge: a band `half` wide along the track (ux, uy) centred on (cx, cy), reaching
 * `reach[0]` out on the -1 side and `reach[1]` on the +1 side, rounded at its ends. The deck over it
 * is `deck` either side of the track.
 */
export interface Gorge { cx: number; cy: number; ux: number; uy: number; half: number; reach: [number, number]; deck: number }

/** True when (x, y) lies in the gorge (before its deck). */
function inGorge(g: Gorge, x: number, y: number): boolean {
  const dx = x - g.cx, dy = y - g.cy;
  const a = dx * g.ux + dy * g.uy, q = -dx * g.uy + dy * g.ux;
  if (Math.abs(a) > g.half) return false;
  const lo = -g.reach[0] + g.half, hi = g.reach[1] - g.half;
  const over = q < lo ? lo - q : q > hi ? q - hi : 0;
  return over * over + a * a <= g.half * g.half;
}

/** A town's place: a flat clearing beside the track (towns.ts makes it a town). */
export interface TownSpot { id: string; route: string; d: number; x: number; y: number; side: 1 | -1; radiusTiles: number }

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
  /** The line's stretches (G10a), or null on a loop or with stretches off. */
  stretchPlan: StretchPlan | null;
  /** Set pieces along the line (G10b), in order along the track; canyons alone for buildWindow's tile test. */
  setPieces: SetPiece[]; canyons: SetPiece[]; trails: SetPiece[]; stops: SetPiece[]; gorges: Gorge[]; tunnels: SetPiece[];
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
  for (const t of towns) best = Math.min(best, Math.sqrt((cx - t.x) * (cx - t.x) + (cy - t.y) * (cy - t.y)) - t.radiusTiles);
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

type SetPieceSettings = MapGenSettings['line']['setPieces'];

/**
 * Set pieces (G10b): the line's horseshoe bends as laid, then a grade or a canyon cut in a stretch
 * by its profile's chances, each clear of the others by `gapTiles`, of towns by `townGapTiles`,
 * and on the map. Canyons also keep clear of rivers. Names come last, in order along the track.
 */
function placeSetPieces(p: WorldPlan, seed: string, c: SetPieceSettings, horseshoes: readonly Horseshoe[], riverDistAt: (x: number, y: number) => number, inMap: (i: number) => boolean): void {
  const { xs, ys, tangents, n, spacing, rows, s } = p;
  const nearest = (q: Vec) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i < n; i++) { const d = (xs[i]! - q.x) * (xs[i]! - q.x) + (ys[i]! - q.y) * (ys[i]! - q.y); if (d < bd) { bd = d; best = i; } }
    return best;
  };
  const blank = { side: 1 as const, inner: 0, outer: 0, level: 0, ramp: 0, wall: [0, 0] as [number, number], trail: null, tower: null, stop: 0, clearing: 0, gorge: null };
  const list: SetPiece[] = [];
  for (const h of horseshoes) {
    const i0 = nearest(h.from), i1 = nearest(h.to);
    if (i1 <= i0) continue;
    list.push({ ...blank, kind: 'horseshoe', name: '', i0, i1, trail: { ax: h.from.x, ay: h.from.y, bx: h.to.x, by: h.to.y, half: c.horseshoe.trailWidthTiles / 2 } });
  }
  const free = (a: number, b: number) => list.every((q) => a > q.i1 + c.gapTiles / spacing || b < q.i0 - c.gapTiles / spacing)
    && p.towns.every((t) => t.d < a * spacing - c.townGapTiles || t.d > b * spacing + c.townGapTiles);
  const onMapAt = (i: number, off: number) => {
    const tg = tangents[i]!;
    for (const side of [-1, 1]) {
      const y = ys[i]! + tg.x * off * side;
      if (y < s.edgeTiles + 2 || y > rows - s.edgeTiles - 2) return false;
    }
    return true;
  };
  for (const st of p.stretchPlan?.list ?? []) {
    const r = rng(`${seed}/set-pieces/${st.index}`);
    // In this order, so the rarer, bigger pieces get first pick of the stretch.
    for (const kind of ['canyon', 'tunnel', 'trestle', 'water', 'grade'] as const) {
      if (r.next() >= st.profile[kind]) continue;
      for (let attempt = 0; attempt < 20; attempt++) {
        const lenTiles = kind === 'water' ? 2 * c.water.crawlTiles
          : kind === 'trestle' ? r.range(c.trestle.gorgeTiles[0], c.trestle.gorgeTiles[1])
          : r.range(c[kind].lengthTiles[0], c[kind].lengthTiles[1]);
        const len = Math.ceil(lenTiles / spacing);
        const margin = Math.ceil((kind === 'canyon' ? c.canyon.rampTiles + 10 : kind === 'grade' ? c.grade.rampTiles : kind === 'water' ? c.water.rampTiles : 20) / spacing);
        const lo = st.i0 + margin, hi = Math.min(st.i1, n) - margin - len;
        if (hi < lo) break;
        const i0 = r.int(lo, hi), i1 = i0 + len;
        if (!free(i0 - margin, i1 + margin)) continue;
        let ok = true;
        for (let i = i0 - margin; i <= i1 + margin && ok; i++) if (!inMap(i)) ok = false;
        if (!ok) continue;
        if (kind === 'grade') { list.push({ ...blank, kind, name: '', i0, i1 }); break; }
        if (kind === 'water') {
          const w = c.water, stop = (i0 + i1) >> 1, side: 1 | -1 = r.next() < 0.5 ? -1 : 1;
          const out = s.corridor.laneTiles + 3, tg = tangents[stop]!;
          const tower = { x: xs[stop]! - tg.y * out * side, y: ys[stop]! + tg.x * out * side };
          if (!onMapAt(stop, out + w.clearingTiles) || riverDistAt(Math.floor(tower.x), Math.floor(tower.y)) < w.clearingTiles + 4) continue;
          list.push({ ...blank, kind, name: '', i0, i1, side, tower, stop, clearing: w.clearingTiles });
          for (let j = Math.max(0, i0 - margin); j <= Math.min(n - 1, i1 + margin); j++) p.stretchOf[j] = -1;
          break;
        }
        if (kind === 'trestle') {
          const t = c.trestle, mid = (i0 + i1) >> 1, tg = tangents[mid]!;
          // Straight across the gorge and a little past it, so the deck is one rectangle.
          for (let i = i0 - margin; i <= i1 + margin && ok; i++) if (tangents[i]!.x * tg.x + tangents[i]!.y * tg.y < 0.97) ok = false;
          if (!ok) continue;
          const half = (len * spacing) / 2;
          // Out to each side as far as the map allows, leaving a way round the end.
          const room = (side: number) => {
            let k = 0;
            while (k < t.reachTiles[1] + 40) { const y = ys[mid]! + tg.x * (k + 1) * side; if (y < s.edgeTiles + 2 || y > rows - s.edgeTiles - 2) break; k++; }
            return k - 24;
          };
          const reach: [number, number] = [Math.min(room(-1), r.range(t.reachTiles[0], t.reachTiles[1])), Math.min(room(1), r.range(t.reachTiles[0], t.reachTiles[1]))];
          if (reach[0] < 20 || reach[1] < 20) continue;
          const g: Gorge = { cx: xs[mid]!, cy: ys[mid]!, ux: tg.x, uy: tg.y, half, reach, deck: s.corridor.carClearTiles - 0.5 };
          // No other track in the gorge (a horseshoe's legs), and clear of towns.
          for (let j = 0; j < n && ok; j += 2) {
            if (j >= i0 - margin && j <= i1 + margin) continue;
            const gx = xs[j]!, gy = ys[j]!;
            if (Math.abs(gx - g.cx) < g.half + Math.max(reach[0], reach[1]) + 12 && inGorge({ ...g, half: g.half + 12, reach: [reach[0] + 12, reach[1] + 12] }, gx, gy)) ok = false;
          }
          const wide = { ...g, half: g.half + 30, reach: [reach[0] + 30, reach[1] + 30] as [number, number] };
          if (!ok || p.towns.some((tw) => inGorge(wide, tw.x, tw.y)) || p.bridges.some((b) => inGorge(wide, b.x + b.w / 2, b.y + b.h / 2))) continue;
          list.push({ ...blank, kind, name: '', i0, i1, gorge: g });
          // The deck: every tile under the cars over the gorge, as one rectangle.
          let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
          for (let j = i0 - margin; j <= i1 + margin; j++) {
            if (!inGorge({ ...g, half: g.half + 1 }, xs[j]!, ys[j]!)) continue;
            bx0 = Math.min(bx0, Math.floor(xs[j]! - g.deck)); bx1 = Math.max(bx1, Math.floor(xs[j]! + g.deck));
            by0 = Math.min(by0, Math.floor(ys[j]! - g.deck)); by1 = Math.max(by1, Math.floor(ys[j]! + g.deck));
          }
          p.bridges.push({ x: bx0, y: by0, w: bx1 + 1 - bx0, h: by1 + 1 - by0, along: Math.abs(g.ux) >= Math.abs(g.uy) ? 'x' : 'y' });
          for (let j = Math.max(0, i0 - margin); j <= Math.min(n - 1, i1 + margin); j++) p.stretchOf[j] = -1;
          break;
        }
        if (kind === 'tunnel') {
          // Room in the band for the mesa and the trail round it.
          const half = Math.min(p.band - TUNNEL_TRAIL_TILES - 4, r.range(c.tunnel.halfWidthTiles[0], c.tunnel.halfWidthTiles[1]));
          for (let i = i0 - margin; i <= i1 + margin && ok; i += 4) {
            if (!onMapAt(i, half + 6) || riverDistAt(Math.floor(xs[i]!), Math.floor(ys[i]!)) < half + 8) ok = false;
          }
          if (!ok) continue;
          const side: 1 | -1 = r.next() < 0.5 ? -1 : 1;
          list.push({ ...blank, kind, name: '', i0, i1, side, outer: half, level: c.tunnel.level, ramp: Math.ceil(TUNNEL_TRAIL_END_TILES / spacing) });
          for (let j = Math.max(0, i0 - margin); j <= Math.min(n - 1, i1 + margin); j++) p.stretchOf[j] = -1;
          break;
        }
        const cc = c.canyon;
        const rim = r.range(cc.rimWidthTiles[0], cc.rimWidthTiles[1]);
        const wall: [number, number] = [r.range(cc.wallTiles[0], cc.wallTiles[1]), r.range(cc.wallTiles[0], cc.wallTiles[1])];
        const side: 1 | -1 = r.next() < 0.5 ? -1 : 1;
        const reach = cc.floorTiles + rim + Math.max(wall[0], wall[1]) + 4;
        for (let i = i0 - margin; i <= i1 + margin && ok; i += 4) {
          if (!onMapAt(i, reach) || riverDistAt(Math.floor(xs[i]!), Math.floor(ys[i]!)) < reach + 4) ok = false;
        }
        if (!ok) continue;
        list.push({ ...blank, kind, name: '', i0, i1, side, inner: cc.floorTiles, outer: cc.floorTiles + rim, level: cc.rimLevel, ramp: Math.ceil(cc.rampTiles / spacing), wall });
        // The lanes through the cut are the floor: no mud bank or rock line along it.
        for (let j = Math.max(0, i0 - margin); j <= Math.min(n - 1, i1 + margin); j++) p.stretchOf[j] = -1;
        break;
      }
    }
  }
  list.sort((a, b) => a.i0 - b.i0);
  // Names: a prefix not used yet while some are left, then the kind's word.
  const r = rng(`${seed}/set-pieces/names`);
  const names = new Set<string>(), prefixes = new Set<string>();
  for (const q of list) {
    const words = c[q.kind].names;
    let name = '', prefix = '';
    for (let tries = 0; tries < 12 && (!name || names.has(name) || (prefixes.has(prefix) && prefixes.size < c.namePrefixes.length)); tries++) {
      prefix = c.namePrefixes[r.int(0, c.namePrefixes.length - 1)]!;
      name = `${prefix} ${words[r.int(0, words.length - 1)]!}`;
    }
    names.add(name); prefixes.add(prefix);
    q.name = name;
  }
  p.setPieces = list;
  p.canyons = list.filter((q) => q.kind === 'canyon');
  p.trails = list.filter((q) => q.trail);
  p.stops = list.filter((q) => q.tower);
  p.gorges = list.flatMap((q) => (q.gorge ? [q.gorge] : []));
  p.tunnels = list.filter((q) => q.kind === 'tunnel');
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
    spawnClear: new Set(), playerSpawn: { x: 0, y: 0 },
    stretchPlan: !closed && o.stretches?.enabled ? planStretches(seed, o.stretches, xs, spacing, townSlots ?? []) : null,
    setPieces: [], canyons: [], trails: [], stops: [], gorges: [], tunnels: [],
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
  if (o.towns) {
    const c = o.towns, r = rng(`${seed}/towns`);
    const reach = c.gapTiles + c.clearingRadiusTiles;
    /** Put a town at sample i if one side is clear of rivers and on the map; false when neither is. */
    const trySpot = (i: number): boolean => {
      const first: 1 | -1 = r.next() < 0.5 ? -1 : 1;
      for (const side of [first, first === 1 ? -1 : 1] as const) {
        const tg = tangents[i]!;
        const x = xs[i]! - tg.y * reach * side, y = ys[i]! + tg.x * reach * side;
        if (y < c.clearingRadiusTiles + s.edgeTiles + 2 || y > rows - c.clearingRadiusTiles - s.edgeTiles - 2) continue;
        // Clear of every river and bridge, with room to spare.
        const span = c.clearingRadiusTiles + 4;
        const wx0 = Math.max(0, Math.floor(x - span)), wy0 = Math.max(0, Math.floor(y - span));
        const wx1 = Math.min(cols - 1, Math.floor(x + span)), wy1 = Math.min(rows - 1, Math.floor(y + span));
        let wet = false;
        if (wx0 <= wx1 && wy0 <= wy1) {
          const w = wx1 - wx0 + 1;
          const { river } = riversIn(p, wx0, wy0, w, wy1 - wy0 + 1);
          for (let dy = -span; dy <= span && !wet; dy++) {
            for (let dx = -span; dx <= span && !wet; dx++) {
              const tx = Math.floor(x + dx), ty = Math.floor(y + dy);
              if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) continue;
              if (river[(ty - wy0) * w + (tx - wx0)] || onDeck(p, tx, ty)) wet = true;
            }
          }
        }
        if (wet) continue;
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
  }

  if (!closed && o.setPieces?.enabled) placeSetPieces(p, seed, o.setPieces, o.horseshoes ?? [], riverDistAt, inMap);
  const inSetPiece = (a: number, b: number, gap: number) => p.setPieces.some((q) => a <= q.i1 + gap / spacing && b >= q.i0 - gap / spacing);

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
    // Canyon cuts (G10b): the wall behind the rim trail, and the wall on the other side right by the cars.
    for (const c of p.canyons) {
      const len = (c.i1 - c.i0) * spacing;
      alongTrack(c.i0, len, c.side, c.outer, c.wall[0]);
      alongTrack(c.i0, len, -c.side, c.inner, c.wall[1]);
    }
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
      if (used.some((u) => sDist(u, mid) < len + 40) || inSetPiece(i, i + len / spacing, 40)) continue;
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
      // Not in a canyon cut or on its ramps, in a tunnel or by a trestle (G10b), where there is no ground beside the track.
      if (attempt < 30 && p.setPieces.some((c) => (c.kind === 'canyon' || c.kind === 'tunnel' || c.kind === 'trestle') && i >= c.i0 - c.ramp - 40 && i <= c.i1 + c.ramp + 40)) continue;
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
  return p;
}

/**
 * The tiles of the window [x0, x0 + w) x [y0, y0 + h), which must lie on the map: zones, heights
 * and (with `scenery`) the scenery on them. Built from the plan and the tiles' positions alone, so
 * any window gives the same tiles as any other window over them.
 */
/** The trail round a tunnel's mesa: this wide, starting this far along the track before it and ending as far past it. */
const TUNNEL_TRAIL_TILES = 4, TUNNEL_TRAIL_END_TILES = 14;
/** A water tower's footprint, blocked. */
const TOWER_RADIUS_TILES = 1.4;

/**
 * What a set piece makes of a tile: open ground at `height` (-1 keeps the land's height), or null
 * when no set piece touches it. `i` is the tile's nearest track sample (-1 beyond the band), `d` its
 * distance to the track and `side` which side it is on.
 */
function setPieceTile(p: WorldPlan, i: number, d: number, side: number, cx: number, cy: number): { height: number; blocked?: true; deep?: true } | null {
  if (i >= 0) {
    for (const c of p.canyons) {
      if (i < c.i0 - c.ramp || i > c.i1 + c.ramp) continue;
      const inCut = i >= c.i0 && i <= c.i1;
      // The floor, on past the ends so the walls' rounded ends never reach the cars.
      if (d < c.inner) return { height: 0 };
      if (side === c.side && d >= c.inner && d < c.outer) {
        const k = inCut ? 1 : i < c.i0 ? (i - (c.i0 - c.ramp)) / c.ramp : (c.i1 + c.ramp - i) / c.ramp;
        return { height: Math.max(0, Math.min(c.level, Math.round(c.level * k))) };
      }
      // The walls, solid along the cut whatever grew there (the mesa stamps carry them on past the band).
      if (inCut && (side === c.side ? d >= c.outer && d < c.outer + c.wall[0] : d >= c.inner && d < c.inner + c.wall[1])) {
        return { height: Math.min(ELEVATION_MAX, c.level + 2), blocked: true };
      }
    }
  }
  // A tunnel: one mesa right over the track, blunt at the portals; the train runs under it. A trail
  // on `side` goes round it from `ramp` samples before one mouth to as far past the other, so
  // forest either side can never shut the way on.
  if (i >= 0) {
    for (const q of p.tunnels) {
      if (i < q.i0 - q.ramp || i > q.i1 + q.ramp) continue;
      if (i >= q.i0 && i <= q.i1) {
        const u = (2 * (i - q.i0)) / (q.i1 - q.i0) - 1, u2 = u * u, u4 = u2 * u2;
        if (d <= Math.max(6, q.outer * Math.sqrt(Math.max(0, 1 - u4 * u4)))) return { height: q.level, blocked: true };
      }
      if (side !== q.side) continue;
      const end = i < q.i0 - q.ramp + TUNNEL_TRAIL_TILES / p.spacing || i > q.i1 + q.ramp - TUNNEL_TRAIL_TILES / p.spacing;
      if ((d >= q.outer + 1 && d < q.outer + 1 + TUNNEL_TRAIL_TILES) || (end && d < q.outer + 1 + TUNNEL_TRAIL_TILES)) return { height: 0 };
    }
  }
  // A water stop's clearing, with the tower standing in it (G10b).
  for (const q of p.stops) {
    const tw = q.tower!, dd = (cx - tw.x) * (cx - tw.x) + (cy - tw.y) * (cy - tw.y);
    if (dd <= TOWER_RADIUS_TILES * TOWER_RADIUS_TILES) return { height: 0, blocked: true };
    if (dd <= q.clearing * q.clearing || (i >= q.i0 && i <= q.i1 && d < p.s.corridor.laneTiles + 1)) return { height: 0 };
  }
  // A trestle's gorge: deep water under the deck, too deep to ride, open only on the deck.
  for (const g of p.gorges) {
    if (!inGorge(g, cx, cy)) continue;
    return d < g.deck ? { height: 0 } : { height: 0, deep: true };
  }
  for (const q of p.trails) {
    const tr = q.trail!;
    const vx = tr.bx - tr.ax, vy = tr.by - tr.ay, len2 = vx * vx + vy * vy;
    const u = Math.max(0, Math.min(1, ((cx - tr.ax) * vx + (cy - tr.ay) * vy) / len2));
    const dx = cx - tr.ax - vx * u, dy = cy - tr.ay - vy * u;
    if (dx * dx + dy * dy <= tr.half * tr.half) return { height: 0 };
  }
  return null;
}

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
    // Set pieces (G10b): a canyon's floor and rim trail, and the trail across a horseshoe's foot.
    const piece = setPieceTile(p, near[t]!, d, near[t]! < 0 ? 0 : sideOf(t, x, y), cx, cy);
    if (piece) {
      if (piece.height >= 0) heights[t] = piece.height;
      zones[t] = piece.blocked ? Z.blocked : piece.deep ? Z.deep : river[t] && !deck[t] ? Z.water : Z.open;
      continue;
    }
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
