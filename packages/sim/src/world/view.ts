// Seeing into a car through an opening (issue #60): riding beside the train, you see the guards
// standing in a cone through a door near you, and any guard close to a door or window on your side. A pure helper the views share, so the player's view
// cone aboard (issue #56) can reuse it. Nothing here changes the sim.
import type { SimConfig } from '../types';
import { carCatalog, carTemplate } from './cars';
import { lineOfSight, toTrain, trainGrid, type TrainGrid } from './guards';

/** A guard to test, in train coordinates (`lx` is train x, `y` the car-frame row). */
export interface ConeGuard { id: number; lx: number; y: number }

/**
 * The guards a viewer at `origin` (train coordinates) sees in a cone along the unit `facing`: within
 * `range` tiles, at a dot product with `facing` of at least `cos` (the cosine of the cone's half
 * angle), and with nothing that blocks sight in between (`lineOfSight`). Returns their ids in order.
 */
export function guardsInCone(g: TrainGrid, origin: { lx: number; y: number }, facing: { x: number; y: number }, cos: number, range: number, guards: readonly ConeGuard[]): number[] {
  const out: number[] = [];
  for (const q of guards) {
    const dx = q.lx - origin.lx, dy = q.y - origin.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > range) continue;
    if (d > 1e-6 && (dx * facing.x + dy * facing.y) / d < cos) continue;
    if (lineOfSight(g, origin.lx, origin.y, q.lx, q.y)) out.push(q.id);
  }
  return out;
}

/** An opening in a car's outer wall you can look in through: its doorway (or window) cell's middle (car frame) and the way in. */
export interface CarOpening { car: number; id: string; kind: 'door' | 'window'; side: 'left' | 'right' | 'front' | 'rear'; x: number; y: number; lx: number; facing: { x: number; y: number } }

/**
 * Every door of a train's cars, side and end, as an opening to look in through: from the middle of
 * the doorway cell, facing into the car (+x is toward the rear, +y toward the right side). With
 * `windows`, every see-through cell of a car's outer wall too (Devlin, PR #74 playtest).
 */
export function trainOpenings(config: SimConfig, cars: readonly string[], windows = false): CarOpening[] {
  const catalog = carCatalog(config), g = trainGrid(config, cars, catalog);
  const types = config.values.cellTypes;
  const out: CarOpening[] = [];
  const facingOf = (side: CarOpening['side']) => side === 'left' ? { x: 0, y: 1 } : side === 'right' ? { x: 0, y: -1 } : side === 'front' ? { x: 1, y: 0 } : { x: -1, y: 0 };
  cars.forEach((id, k) => {
    const t = carTemplate(catalog, id);
    for (const ep of t.entryPoints) {
      const x = ep.cell[0] + 0.5, y = ep.cell[1] + 0.5;
      out.push({ car: k, id: ep.id, kind: 'door', side: ep.side, x, y, lx: toTrain(g, k, x), facing: facingOf(ep.side) });
    }
    if (!windows) return;
    const { cols, rows } = t.size;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const side = r === 0 ? 'left' : r === rows - 1 ? 'right' : c === 0 ? 'front' : c === cols - 1 ? 'rear' : null;
        if (!side) continue;
        const type = types[t.cells[r * cols + c]!];
        // A window: it blocks walking but not sight (a doorway is already an entry point).
        if (!type || type.blocksSight || !type.blocksMove) continue;
        const x = c + 0.5, y = r + 0.5;
        out.push({ car: k, id: `window-${c}-${r}`, kind: 'window', side, x, y, lx: toTrain(g, k, x), facing: facingOf(side) });
      }
    }
  });
  return out;
}

/** Side doors are the only openings visible while boarding from alongside a train. */
export function sideDoorOpenings(config: SimConfig, cars: readonly string[]): CarOpening[] {
  return trainOpenings(config, cars).filter((o) => o.kind === 'door' && (o.side === 'left' || o.side === 'right'));
}

/**
 * The guards standing within `near` tiles of one of `openings` (Devlin, PR #74 playtest: from outside
 * you see a guard by a door or window). Distances in train coordinates; returns their ids in order.
 */
export function guardsNearOpenings(openings: readonly CarOpening[], near: number, guards: readonly ConeGuard[]): number[] {
  const n2 = near * near;
  return guards.filter((q) => openings.some((o) => (q.lx - o.lx) ** 2 + (q.y - o.y) ** 2 <= n2)).map((q) => q.id);
}
