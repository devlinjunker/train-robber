// A car interior in the isometric view, drawn from its layout (present/carLayout.ts, read from the
// template and the cell catalog): the floor with flat patches for walkable cells that are not plain
// floor (doors, rugs, creaky boards), a box per cell that stands up (walls, windows, crates,
// barrels, and benches as low seats), and the loot lying in it. Used for the car you are aboard,
// and for the `?car=` debug scene.
import type { Graphics } from 'pixi.js';
import { carToWorld, type CarPose, type CellTypeDef, type PreparedCar } from '@train-robber/sim';
import { drawBox, groundEllipse, isoPoly, boxCorners, shade, type Box } from './draw';
import { depthOf } from '../../../projection';
import { carLayout, colourOf } from '../../../present/carLayout';

export const FLOOR_COLOUR = 0x846446;
const STASH_COLOUR = 0x5a4a3a;
/** Loot colour by item category; unknown categories are gold. */
export const CATEGORY_COLOURS: Record<string, number> = { mail: 0xf0e6c8, cash: 0x6cbf6c, valuables: 0xd070e0, prize: 0xe8b830 };

export interface InteriorLoot { id: number; x: number; y: number; item: string; hidden: boolean }

export interface InteriorInput {
  car: CarPose;
  template: PreparedCar;
  cellTypes: readonly CellTypeDef[];
  /** Loot lying in this car, in its frame. */
  loot: readonly InteriorLoot[];
  /** Item definitions, for loot size and colour. */
  items: Readonly<Record<string, { weight: number; category: string }>>;
  /** The loot being searched, drawn with a ring. */
  searching: number | null;
  /** Loot within reach of E, drawn with a fainter ring. */
  inReach: number | null;
  timeSec: number;
  /** Only the cells whose centre lies in this span along the car (from its centre toward the front): the part of a car you peek into. */
  openAlong?: readonly [number, number];
}

/**
 * Draws into `floor` (flat, under everything) and into sortable pieces from `piece`. `boxPiece`
 * gives the piece for a cell's box already drawn (the world scene shares one cached drawing
 * between every cell of the same shape, since a car has dozens of wall cells and redrawing them
 * all every frame aboard was a good share of the frame); without it each box is drawn afresh.
 */
export function drawInterior(floor: Graphics, piece: () => Graphics, input: InteriorInput, boxPiece?: (b: Box, colour: number) => Graphics): void {
  const { car, template: t, cellTypes } = input;
  const cellBox = (c: number, r: number, half: number, z1: number): Box => {
    const at = carToWorld(car, c + 0.5, r + 0.5);
    return { x: at.x, y: at.y, ux: car.ux, uy: car.uy, halfLength: half, halfWidth: half, z0: 0, z1 };
  };
  const oa = input.openAlong;
  if (!oa) floor.poly(isoPoly(boxCorners({ ...car, z0: 0, z1: 0 }), 0.02)).fill(FLOOR_COLOUR);
  else {
    const mid = (oa[0] + oa[1]) / 2;
    floor.poly(isoPoly(boxCorners({ ...car, x: car.x + car.ux * mid, y: car.y + car.uy * mid, halfLength: (oa[1] - oa[0]) / 2, z0: 0, z1: 0 }), 0.02)).fill(FLOOR_COLOUR);
  }
  for (const cell of carLayout(t, cellTypes).cells) {
    const along = car.halfLength - (cell.col + 0.5);
    if (oa && (along < oa[0] || along > oa[1])) continue;
    if (cell.shape === 'floor') continue;
    const colour = colourOf(cell.type.colour);
    if (cell.shape === 'patch') {
      floor.poly(isoPoly(boxCorners(cellBox(cell.col, cell.row, 0.5, 0)), 0.03)).fill(colour);
      continue;
    }
    const b = cellBox(cell.col, cell.row, cell.half, cell.height);
    let g: Graphics;
    if (boxPiece) g = boxPiece(b, colour);
    else { g = piece(); drawBox(g, b, colour); }
    g.zIndex = depthOf(b.x, b.y);
  }
  for (const l of input.loot) {
    const def = input.items[l.item];
    const heavy = (def?.weight ?? 0) >= 2;
    const at = carToWorld(car, l.x, l.y);
    const half = l.hidden ? 0.3 : heavy ? 0.36 : 0.2;
    const b: Box = { x: at.x, y: at.y, ux: car.ux, uy: car.uy, halfLength: half, halfWidth: half * 0.8, z0: 0, z1: l.hidden ? 0.3 : heavy ? 0.55 : 0.3 };
    const g = piece();
    if (l.id === input.searching || l.id === input.inReach) {
      groundEllipse(g, at.x, at.y, 0.6, 0.04).stroke({ width: 3, color: 0xffffff, alpha: l.id === input.searching ? 0.9 : 0.45 });
    }
    // Visible loot pulses gently so it reads as something to take; a hidden stash does not.
    const glow = l.hidden ? 1 : 1 + 0.18 * Math.sin(input.timeSec * 4 + l.id);
    drawBox(g, b, shade(l.hidden ? STASH_COLOUR : CATEGORY_COLOURS[def?.category ?? ''] ?? 0xe8b830, glow));
    g.zIndex = depthOf(at.x, at.y) + 0.01;
  }
}
