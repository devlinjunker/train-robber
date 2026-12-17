// Raised ground in the isometric view: draws the height field (present/heightField.ts) in depth
// strips that sort with the horse and cars, like the boulders, with cliff faces toward the viewer.
// Plateaus are drawn as mesas by iso/mesa.ts.
import type { Container } from 'pixi.js';
import type { MapDef, Zone } from '@train-robber/config';
import { facesViewer, isoPoly, mix, shade, oval } from './draw';
import { GROUND, hash, mudPuddle, MUD_COLOUR, sandSpot, SPOT_COLOURS, spotPoly, ZONE_COLOURS } from './terrain';
import { cullSorted, LazyChunks, regionUnits, SortedCells, sortedAcross, type BuildBudget, type BuildSteps, type Chunk, type TileBox } from './cells';
import { FOREST_FLOOR } from './scenery';
import { mapTiles, type MapTiles } from '../../../present/tiles';
import { isoX, isoY } from '../../../projection';
import { LEVEL_TILES, type HeightField } from '../../../present/heightField';
const CLIFF_COLOUR = 0x8c7a62;
const SCREE_COLOUR = 0x9c8462, SCREE_TILES = 3;
// Water keeps its colour on a hill too, so a lake or river doesn't vanish under raised ground (Devlin, PR #25).
const SURFACE: Partial<Record<Zone, number>> = { ...ZONE_COLOURS, open: GROUND };

export interface HeightLayer {
  /** The sortable pieces built so far. */
  readonly chunks: readonly Chunk[];
  /** Build what has come near a box of world tiles, and put the pieces that overlap it into the sorted container; true while some still wait for budget. */
  cull(view: TileBox, budget?: BuildBudget): boolean;
}

/**
 * Draw every tile with any raised corner: its surface, lit by which way it slopes, then the
 * cliff faces toward the viewer where the next tile's edge is lower. A tile sorts by its back
 * corner (x + y), so it covers what stands behind it and is covered by what stands on or in front of it.
 * Pieces go into `objects` (the depth-sorted container) only while on screen. `forest` tiles
 * (scenery.ts forestTiles) take the forest floor colour, as they do on flat ground. Built per
 * region of `region` tiles as they come near the view (all at once with one region).
 */
export function createHeightLayer(map: MapDef, field: HeightField, objects: Container, forest: (x: number, y: number) => boolean = () => false, region = Math.max(map.size.cols, map.size.rows), hooks: { onBuild?(c: Chunk[]): void; onDrop?(c: Chunk[]): void } = {}, tiles: MapTiles = mapTiles(map, null)): HeightLayer {
  if (!field.raised) return { chunks: [], cull: () => false };
  const { cols, rows } = map.size;
  // Scree: ground near a mesa turns from grass to broken rock toward the cliff foot (scree in build).
  const build = function* (r: TileBox): BuildSteps {
    const cells = new SortedCells('ground', sortedAcross(map, region));
    // Plateau labels over the region and SCREE_TILES round it, read once: scree and hidden look
    // at dozens of neighbours per tile.
    const M = SCREE_TILES, mx0 = r.x0 - M, my0 = r.y0 - M, MW = r.x1 - r.x0 + 2 * M, MH = r.y1 - r.y0 + 2 * M;
    const label = new Int32Array(MW * MH);
    for (let y = 0; y < MH; y++) {
      for (let x = 0; x < MW; x++) label[y * MW + x] = field.plateauOf(mx0 + x, my0 + y);
      if (y % 8 === 7) yield;
    }
    const labelAt = (x: number, y: number) => label[(y - my0) * MW + (x - mx0)]!;
    const scree = (x: number, y: number) => {
      if (labelAt(x, y) >= 0) return 1;
      let d2 = Infinity;
      for (let dy = -SCREE_TILES; dy <= SCREE_TILES; dy++) for (let dx = -SCREE_TILES; dx <= SCREE_TILES; dx++) {
        if (labelAt(x + dx, y + dy) >= 0) d2 = Math.min(d2, dx * dx + dy * dy);
      }
      return Math.max(0, 1 - (Math.sqrt(d2) - 1) / SCREE_TILES);
    };
    const hidden = (x: number, y: number) => {
      const k = labelAt(x, y);
      if (k < 0) return false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (labelAt(x + dx, y + dy) !== k) return false;
      return true;
    };
    for (let y = r.y0; y < r.y1; y++) {
      for (let x = r.x0; x < r.x1; x++) {
        const [tl, tr, br, bl] = field.corners(x, y);
        if (tl + tr + br + bl === 0 || hidden(x, y)) continue;
        const g = cells.at(x + y - 0.01, x + 0.5, y + 0.5, Math.max(tl, tr, br, bl));
        const zone = map.zoneLegend[tiles.zone(x, y)]!;
        const t = scree(x, y) * (0.75 + 0.25 * hash(x * 3, y * 5));
        const woods = forest(x, y);
        const base = woods ? FOREST_FLOOR : mix(SURFACE[zone] ?? GROUND, SCREE_COLOUR, zone === 'open' || zone === 'blocked' ? t : 0);
        // Slopes rising toward +x or +y face the light (from up the screen) and are brighter.
        const sx = (tr + br - tl - bl) / 2, sy = (bl + br - tl - tr) / 2;
        const wet = zone === 'water' || zone === 'deep';
        const k = wet ? 1 : Math.min(1.3, Math.max(0.65, 1 + 0.6 * (sx + sy))) * (1 + 0.025 * Math.max(tl, tr, br, bl));
        g.poly([...isoPoly([[x, y]], tl), ...isoPoly([[x + 1, y]], tr), ...isoPoly([[x + 1, y + 1]], br), ...isoPoly([[x, y + 1]], bl)]).fill(shade(base, k));
        // Sand spots and mud puddles, as on flat ground, at the height of the slope under them.
        const spot = zone === 'open' ? sandSpot(x, y) : null;
        if (spot) g.poly(spotPoly(spot, field.groundZ(spot.x, spot.y))).fill(mix(SPOT_COLOURS[spot.k]!, SCREE_COLOUR, t * 0.6));
        const puddle = zone === 'slow' ? mudPuddle(x, y) : null;
        if (puddle) {
          const z = field.groundZ(puddle.x, puddle.y);
          g.poly(spotPoly({ x: puddle.x, y: puddle.y, r: puddle.s * 1.4 }, z)).fill(shade(MUD_COLOUR, 0.8 * k));
          if (puddle.glint) oval(g, isoX(puddle.x, puddle.y) - puddle.s * 8, isoY(puddle.x, puddle.y, z) - puddle.s * 3, puddle.s * 9, puddle.s * 2.5).fill({ color: 0xffffff, alpha: 0.18 });
        }
        // Cliff faces on the +x edge (TR to BR) and the +y edge (BR to BL), down to the neighbour's edge.
        const faces: [number, number, number, number, number, number, number, number, number, number][] = [];
        const [ntl, , , nbl] = field.corners(x + 1, y);
        faces.push([x + 1, y, x + 1, y + 1, tr, br, x + 1 < cols ? ntl : 0, x + 1 < cols ? nbl : 0, 1, 0]);
        const [ntl2, ntr2] = field.corners(x, y + 1);
        faces.push([x + 1, y + 1, x, y + 1, br, bl, y + 1 < rows ? ntr2 : 0, y + 1 < rows ? ntl2 : 0, 0, 1]);
        for (const [ax, ay, ex, ey, za, ze, la, le, nx, ny] of faces) {
          if (za - la < 0.05 && ze - le < 0.05) continue;
          if (!facesViewer(nx, ny)) continue;
          const kf = 0.72 + 0.16 * (ny - nx);
          g.poly([...isoPoly([[ax, ay]], la), ...isoPoly([[ex, ey]], le), ...isoPoly([[ex, ey]], ze), ...isoPoly([[ax, ay]], za)]).fill(shade(CLIFF_COLOUR, kf));
          // Strata: a darker line across the face every level.
          for (let z = LEVEL_TILES; z < Math.max(za, ze) - 0.05; z += LEVEL_TILES) {
            if (z <= Math.min(la, le)) continue;
            g.moveTo(...(isoPoly([[ax, ay]], Math.min(z, za)) as [number, number])).lineTo(...(isoPoly([[ex, ey]], Math.min(z, ze)) as [number, number]));
          }
          g.stroke({ width: 1.5, color: shade(CLIFF_COLOUR, kf * 0.75) });
        }
      }
      yield;
    }
    return cells.chunks();
  };
  // Raised ground stands at most a few levels high, which reaches that far up the screen.
  const lazy = new LazyChunks(regionUnits(map, region, 12, build), hooks);
  if (region >= Math.max(cols, rows)) lazy.buildAll();
  return {
    get chunks() { return lazy.chunks; },
    cull(view, budget) {
      const waiting = lazy.update(view, budget);
      cullSorted(lazy.chunks, view, objects);
      return waiting;
    },
  };
}