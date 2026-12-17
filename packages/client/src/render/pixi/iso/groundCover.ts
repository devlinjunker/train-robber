// Grass tufts and scrub brush scattered over open ground at random each time a map loads. Not
// part of any map file and never seen by the sim: it only breaks up the plain grass.
import { Container, Graphics } from 'pixi.js';
import type { MapDef } from '@train-robber/config';
import { mapTiles, type MapTiles } from '../../../present/tiles';
import { addChunks, Cells, cullChunks, LazyChunks, regionUnits, type BuildBudget, type BuildSteps, type Chunk, type TileBox } from './cells';
import { groundEllipse, shade, oval } from './draw';
import { isoX, isoY } from '../../../projection';
import { GROUND } from './terrain';

/** Items per open tile. */
const GRASS_DENSITY = 0.14, SCRUB_DENSITY = 0.03;
/**
 * Thick patches (Devlin, 2026-10-13: "some thick patches of grass and shrub would be nice"): one
 * per this many tiles of map, densest at the centre. Looks only; they never slow the horse.
 */
const PATCH_EVERY = 2500, PATCH_GRASS = 0.9, PATCH_SCRUB = 0.35;
/** Keep this many tiles round the track bare, so the ties and the lanes beside the cars read clearly. */
const TRACK_CLEAR = 2;
/** Drawn in square cells of this many tiles, so off-screen cells cull. */
const CELL = 24;
const GRASS = [shade(GROUND, 1.3), 0x9fae58, 0xb3b066];
const SCRUB = [0x8a8a4e, 0x7d7448, 0x6f7f45];
const TWIG = 0x5b4a33;

/** A seeded generator (mulberry32), so `?groundSeed=` can repeat a layout for screenshots. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Open tiles away from the track in a box of tiles, where ground cover may go: 1 per tile, row-major over the box. */
function coverTiles(map: MapDef, tiles: MapTiles, box: TileBox, samples: (box: TileBox) => Iterable<[number, number]>): Uint8Array {
  const w = box.x1 - box.x0, h = box.y1 - box.y0;
  const open = map.zoneLegend.indexOf('open');
  const ok = new Uint8Array(w * h);
  for (let y = box.y0; y < box.y1; y++) for (let x = box.x0; x < box.x1; x++) ok[(y - box.y0) * w + (x - box.x0)] = tiles.zone(x, y) === open ? 1 : 0;
  for (const [sx, sy] of samples(box)) {
    for (let ty = Math.floor(sy - TRACK_CLEAR); ty <= sy + TRACK_CLEAR; ty++) {
      for (let tx = Math.floor(sx - TRACK_CLEAR); tx <= sx + TRACK_CLEAR; tx++) {
        if (tx >= box.x0 && ty >= box.y0 && tx < box.x1 && ty < box.y1) ok[(ty - box.y0) * w + (tx - box.x0)] = 0;
      }
    }
  }
  return ok;
}

/** Track samples near a box (within TRACK_CLEAR + 1 tiles), from a grid of them built once. */
function sampleFinder(map: MapDef): (box: TileBox) => Iterable<[number, number]> {
  const S = 32, cells = new Map<number, [number, number][]>();
  for (const r of map.routes) {
    const { x, y } = r.samples;
    for (let i = 0; i < x.length; i++) {
      const k = Math.floor(y[i]! / S) * 100_003 + Math.floor(x[i]! / S);
      const list = cells.get(k);
      if (list) list.push([x[i]!, y[i]!]); else cells.set(k, [[x[i]!, y[i]!]]);
    }
  }
  return function* (box) {
    const m = TRACK_CLEAR + 1;
    for (let cy = Math.floor((box.y0 - m) / S); cy <= Math.floor((box.y1 + m) / S); cy++) {
      for (let cx = Math.floor((box.x0 - m) / S); cx <= Math.floor((box.x1 + m) / S); cx++) yield* cells.get(cy * 100_003 + cx) ?? [];
    }
  };
}

/**
 * A tuft: a few thin blades fanning up from one spot. `simple` gets the far-zoom version, one
 * blade-shaped triangle in the same colour, drawn from the same random draws so both match.
 */
function drawGrass(g: Graphics, x: number, y: number, s: number, r: () => number, simple?: Graphics): void {
  const bx = isoX(x, y), by = isoY(x, y);
  const color = GRASS[Math.floor(r() * GRASS.length)]!;
  simple?.poly([bx - 5 * s, by, bx + 5 * s, by, bx, by - 16 * s]).fill(color);
  const blades = 3 + Math.floor(r() * 3);
  for (let j = 0; j < blades; j++) {
    const lean = (j / (blades - 1) - 0.5) * 14 * s + (r() - 0.5) * 4;
    const h = (11 + r() * 9) * s, w = 2 * s;
    g.poly([bx - w + lean * 0.2, by, bx + w + lean * 0.2, by, bx + lean, by - h]);
  }
  g.fill(color);
}

/** A scrub brush: a low, ragged clump of dull olive with bare twigs poking out of the top. `simple` gets one oval of it, for far out. */
function drawScrub(g: Graphics, x: number, y: number, s: number, r: () => number, simple?: Graphics): void {
  groundEllipse(g, x + 0.12, y + 0.12, 0.38 * s).fill({ color: 0x000000, alpha: 0.18 });
  const bx = isoX(x, y), by = isoY(x, y, 0.2 * s);
  const color = SCRUB[Math.floor(r() * SCRUB.length)]!;
  if (simple) oval(simple, bx, by - 2 * s, 13 * s, 7 * s).fill(color);
  for (let j = 0; j < 5; j++) {
    const ox = (r() - 0.5) * 20 * s, oy = (r() - 0.5) * 6 * s;
    oval(g, bx + ox, by + oy, (6 + r() * 4) * s, (4.5 + r() * 2.5) * s);
  }
  g.fill(color);
  oval(g, bx - 3 * s, by - 3 * s, 5 * s, 3.5 * s).fill(shade(color, 1.2));
  for (let j = 0; j < 4; j++) {
    const tx = bx + (r() - 0.5) * 18 * s, ty = by - 2 * s, h = (9 + r() * 7) * s;
    g.poly([tx - 1.2, ty, tx + 1.2, ty, tx + (r() - 0.5) * 10 * s, ty - h]);
  }
  g.fill(TWIG);
}

/** A thick patch: an ellipse of tiles where grass and scrub grow densely. */
interface Patch { x: number; y: number; rx: number; ry: number }

/** Some thick patches at random over the map, about one per PATCH_EVERY tiles of map. */
function placePatches(map: MapDef, r: () => number): Patch[] {
  const { cols, rows } = map.size;
  return Array.from({ length: Math.round((cols * rows) / PATCH_EVERY) }, () => ({
    x: r() * cols, y: r() * rows, rx: 3 + r() * 5, ry: 3 + r() * 5,
  }));
}

/** How far into a patch a tile is: 1 at the centre, 0 at the edge and outside. */
function patchDepth(patches: readonly Patch[], x: number, y: number): number {
  let best = 0;
  for (const p of patches) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry, d = 1 - Math.sqrt(dx * dx + dy * dy);
    if (d > best) best = d;
  }
  return best;
}

/**
 * Scatter grass and scrub over the map's open ground, away from the track, with a few thick
 * patches, as cells of Graphics to add under everything else on the ground. Built per region of
 * `region` tiles as it comes near the view; with one region (small maps) it is built at once.
 * `simpleLayer` holds the same items drawn plainly (a triangle per tuft, an oval per scrub), shown
 * instead of `layer` at far zoom, where the full drawing costs many triangles and can't be seen.
 */
export function createGroundCover(map: MapDef, seed: number, region = Math.max(map.size.cols, map.size.rows), tiles: MapTiles = mapTiles(map, null)): { layer: Container; simpleLayer: Container; readonly chunks: readonly Chunk[]; cull(view: TileBox, budget?: BuildBudget): boolean } {
  const { cols, rows } = map.size;
  // A whole map works its cover tiles out once; a streamed one per region, from the tiles round it.
  const allSamples = (): Iterable<[number, number]> => map.routes.flatMap((r) => r.samples.x.map((x, i): [number, number] => [x, r.samples.y[i]!]));
  const wholeOk = tiles.streamed ? null : coverTiles(map, tiles, { x0: 0, y0: 0, x1: cols, y1: rows }, allSamples);
  const near = tiles.streamed ? sampleFinder(map) : null;
  const whole = region >= Math.max(cols, rows);
  const patches = placePatches(map, rng(seed));
  // Patches only matter near their centres, so look them up per cell of the patch grid.
  const patchesNear = new Map<number, Patch[]>();
  for (const p of patches) {
    for (let cy = Math.floor((p.y - p.ry) / CELL); cy <= Math.floor((p.y + p.ry) / CELL); cy++) {
      for (let cx = Math.floor((p.x - p.rx) / CELL); cx <= Math.floor((p.x + p.rx) / CELL); cx++) {
        const k = cy * 100000 + cx;
        patchesNear.set(k, [...(patchesNear.get(k) ?? []), p]);
      }
    }
  }
  const layer = new Container();
  layer.label = 'iso-ground-cover';
  const simpleLayer = new Container();
  simpleLayer.label = 'iso-ground-cover-simple';
  simpleLayer.visible = false;
  // One map-wide stream after the patches when built whole, as before; a stream per region otherwise, so a region looks the same each time it is rebuilt.
  const wholeStream = whole ? (() => { const r = rng(seed); placePatches(map, r); return r; })() : null;
  const build = function* (reg: TileBox, index: number): BuildSteps {
    const r = wholeStream ?? rng((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
    const cells = new Cells(CELL), simple = new Cells(CELL);
    // The region's cover tiles and the row and column before it, which the clump test reads.
    const box = { x0: Math.max(0, reg.x0 - 1), y0: Math.max(0, reg.y0 - 1), x1: reg.x1, y1: reg.y1 };
    const local = wholeOk ? null : coverTiles(map, tiles, box, near!);
    yield;
    const bw = box.x1 - box.x0;
    const ok = wholeOk ? (x: number, y: number) => wholeOk[y * cols + x] === 1 : (x: number, y: number) => local![(y - box.y0) * bw + (x - box.x0)] === 1;
    // Row by row; the items are small enough that strict back-to-front order doesn't show.
    for (let ty = reg.y0; ty < reg.y1; ty++) {
      for (let tx = reg.x0; tx < reg.x1; tx++) {
        // The tiles behind (up the screen) must be open too, or a clump would poke over water or rock.
        if (!ok(tx, ty) || tx === 0 || ty === 0 || !ok(tx, ty - 1) || !ok(tx - 1, ty) || !ok(tx - 1, ty - 1)) continue;
        const thick = patchDepth(patchesNear.get(Math.floor(ty / CELL) * 100000 + Math.floor(tx / CELL)) ?? [], tx + 0.5, ty + 0.5);
        const grass = GRASS_DENSITY + thick * (PATCH_GRASS - GRASS_DENSITY), scrub = SCRUB_DENSITY + thick * (PATCH_SCRUB - SCRUB_DENSITY);
        // A thick tile can hold more than one item.
        for (let n = 0; n < 1 + Math.floor(thick * 2); n++) {
          const roll = r();
          if (roll >= grass + scrub) continue;
          const x = tx + r(), y = ty + r(), size = 0.75 + r() * 0.5 + thick * 0.3;
          if (roll < scrub) drawScrub(cells.at(x, y), x, y, size, r, simple.at(x, y));
          else drawGrass(cells.at(x, y), x, y, size, r, simple.at(x, y));
        }
      }
      yield;
    }
    const chunks = cells.chunks(), simpleChunks = simple.chunks();
    addChunks(layer, chunks);
    addChunks(simpleLayer, simpleChunks);
    return [...chunks, ...simpleChunks];
  };
  const lazy = new LazyChunks(regionUnits(map, region, 2, build));
  if (whole) lazy.buildAll();
  return {
    layer, simpleLayer,
    get chunks() { return lazy.chunks; },
    cull(view, budget) {
      const waiting = lazy.update(view, budget);
      cullChunks(lazy.chunks, view);
      return waiting;
    },
  };
}
