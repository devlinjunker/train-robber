// A car template read for display: what each cell is (open floor, a flat patch you walk over, a
// box that stands up), how tall it stands, where the side doors run and what you can reach on
// foot. The template (built from Tiled by `tools build-cars`) and the cell catalog stay the only
// source; this only interprets them, the same for every renderer, so a door stays a door whether
// it is drawn as a sprite or a 3D model (docs/architecture/renderer-decoupling-audit.md step 3).
// Heights are in tiles of z, the same unit the iso view and a 3D view use.
import { cellOpen, type CellTypeDef, type PreparedCar } from '@train-robber/sim';

/** Heights in tiles: low enough that you see over the walls into the car. */
export const WALL_HEIGHT = 0.9, PROP_HEIGHT = 0.75, SEAT_HEIGHT = 0.35;
/** Half the footprint of a box cell: barrels are narrower than a cell, everything else fills it. */
export const BOX_HALF = 0.5, BARREL_HALF = 0.36;

/** A catalog colour (`#rrggbb`) as a number. */
export const colourOf = (hex: string): number => parseInt(hex.slice(1), 16);

/** How tall a cell type stands: blockers by whether they also block sight, cover you can walk over as a seat, the rest flat. */
export function cellHeight(t: Pick<CellTypeDef, 'blocksMove' | 'blocksSight' | 'cover'>): number {
  if (t.blocksMove) return t.blocksSight ? WALL_HEIGHT : PROP_HEIGHT;
  return t.cover > 0 ? SEAT_HEIGHT : 0;
}

/**
 * How a cell shows: `floor` is plain floor (the car's floor covers it), `patch` a flat walkable
 * cell that is not plain floor (a door, a rug, creaky boards), `box` anything that stands up
 * (walls, windows, crates, barrels, and benches as low seats).
 */
export type CellShape = 'floor' | 'patch' | 'box';

export interface LayoutCell {
  /** Column along the car (0 at the front) and row across it (0 on the left). */
  col: number;
  row: number;
  type: CellTypeDef;
  shape: CellShape;
  /** Height in tiles of z (0 for floor and patches). */
  height: number;
  /** Half the footprint in tiles: BARREL_HALF for barrels, else BOX_HALF. */
  half: number;
}

/** A side door's stretch along the car, in tiles from the car's centre toward its front. */
export interface DoorSpan { side: 'left' | 'right'; a0: number; a1: number }

export interface CarLayout {
  template: PreparedCar;
  /** Every cell, row-major, as `template.cells`. */
  cells: readonly LayoutCell[];
  /** The side doors as drawn on the outside: door cells on the first or last row. End doors are not drawn outside. */
  sideDoors: readonly DoorSpan[];
}

/** One cell read for display. */
export function layoutCell(type: CellTypeDef, col: number, row: number): LayoutCell {
  const height = cellHeight(type);
  const shape: CellShape = height > 0 ? 'box' : type.id === 'floor' ? 'floor' : 'patch';
  return { col, row, type, shape, height, half: shape === 'box' && type.id === 'barrel' ? BARREL_HALF : BOX_HALF };
}

/** Side door spans of a template, as [from, to] along the car from its centre toward the front. */
export function sideDoorSpans(t: PreparedCar, cellTypes: readonly CellTypeDef[]): DoorSpan[] {
  const door = cellTypes.findIndex((c) => c.id === 'door');
  const hl = t.size.cols / 2, spans: DoorSpan[] = [];
  t.cells.forEach((cell, i) => {
    const col = i % t.size.cols, row = Math.floor(i / t.size.cols);
    if (cell !== door || (row !== 0 && row !== t.size.rows - 1)) return;
    spans.push({ side: row === 0 ? 'left' : 'right', a0: hl - col - 1, a1: hl - col });
  });
  return spans;
}

const layouts = new WeakMap<PreparedCar, WeakMap<readonly CellTypeDef[], CarLayout>>();

/** A template's layout, worked out once per template and cell catalog. */
export function carLayout(t: PreparedCar, cellTypes: readonly CellTypeDef[]): CarLayout {
  let byCatalog = layouts.get(t);
  if (!byCatalog) { byCatalog = new WeakMap(); layouts.set(t, byCatalog); }
  let out = byCatalog.get(cellTypes);
  if (out) return out;
  const { cols } = t.size;
  const cells = Array.from(t.cells, (cell, i) => layoutCell(cellTypes[cell]!, i % cols, Math.floor(i / cols)));
  out = { template: t, cells, sideDoors: sideDoorSpans(t, cellTypes) };
  byCatalog.set(cellTypes, out);
  return out;
}

/** Cells reachable on foot from a cell of a template, as a row-major mask. */
export function reachableFrom(t: PreparedCar, start: readonly [number, number]): Uint8Array {
  const { cols, rows } = t.size;
  const seen = new Uint8Array(cols * rows);
  if (!cellOpen(t, start[0], start[1])) return seen;
  const stack: [number, number][] = [[start[0], start[1]]];
  seen[start[1] * cols + start[0]] = 1;
  while (stack.length) {
    const [c, r] = stack.pop()!;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc, nr = r + dr;
      if (!cellOpen(t, nc, nr) || seen[nr * cols + nc]) continue;
      seen[nr * cols + nc] = 1;
      stack.push([nc, nr]);
    }
  }
  return seen;
}
