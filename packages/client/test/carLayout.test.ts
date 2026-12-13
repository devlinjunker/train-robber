// Car templates read for display (present/carLayout.ts): every renderer draws doors, walls,
// barrels and seats from this, so it must follow the template and cell catalog exactly.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { carCatalog } from '@train-robber/sim';
import { testConfig } from './fixtures';
import { BARREL_HALF, BOX_HALF, carLayout, PROP_HEIGHT, reachableFrom, SEAT_HEIGHT, WALL_HEIGHT } from '../src/present/carLayout';

// The real templates built from Tiled and the real cell catalog, not the sim's small test set.
const content = (file: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../content/base/${file}`, import.meta.url)), 'utf8'));
const config = testConfig({}, 'layout01', { carTemplates: content('car-templates.json').cars, cellTypes: content('cell-types.json').cellTypes });
const catalog = carCatalog(config);
const cellTypes = config.values.cellTypes;

describe('car layouts', () => {
  it('covers every template in the catalog', () => {
    expect(catalog.size).toBeGreaterThan(5);
  });

  for (const [id, t] of catalog) {
    it(`${id}: each cell takes its shape and height from the cell catalog`, () => {
      const layout = carLayout(t, cellTypes);
      expect(layout.cells.length).toBe(t.size.cols * t.size.rows);
      layout.cells.forEach((c, i) => {
        expect(c.type).toBe(cellTypes[t.cells[i]!]);
        expect([c.col, c.row]).toEqual([i % t.size.cols, Math.floor(i / t.size.cols)]);
        const ty = c.type;
        const height = ty.blocksMove ? (ty.blocksSight ? WALL_HEIGHT : PROP_HEIGHT) : ty.cover > 0 ? SEAT_HEIGHT : 0;
        expect(c.height).toBe(height);
        expect(c.shape).toBe(height > 0 ? 'box' : ty.id === 'floor' ? 'floor' : 'patch');
        expect(c.half).toBe(c.shape === 'box' && ty.id === 'barrel' ? BARREL_HALF : BOX_HALF);
        // A cell you can walk on never stands taller than a seat.
        if (!ty.blocksMove) expect(c.height).toBeLessThanOrEqual(SEAT_HEIGHT);
      });
    });

    it(`${id}: side doors drawn outside are the template's side doors`, () => {
      const { sideDoors } = carLayout(t, cellTypes);
      const hl = t.size.cols / 2;
      expect(sideDoors.some((d) => d.side === 'left')).toBe(t.sideDoors.left);
      expect(sideDoors.some((d) => d.side === 'right')).toBe(t.sideDoors.right);
      // Every boarding door (a left or right entry point) is inside a drawn door span on its side.
      for (const ep of t.entryPoints) {
        if (ep.side !== 'left' && ep.side !== 'right') continue;
        const along = hl - ep.cell[0] - 0.5;
        expect(sideDoors.some((d) => d.side === ep.side && d.a0 <= along && along <= d.a1), `${ep.id} at ${ep.cell}`).toBe(true);
      }
    });

    it(`${id}: every entry point reaches its own cell on foot`, () => {
      for (const ep of t.entryPoints) {
        const seen = reachableFrom(t, ep.cell);
        expect(seen[ep.cell[1] * t.size.cols + ep.cell[0]]).toBe(1);
      }
    });
  }

  it('reaches nothing from a blocked cell, and is worked out once per template', () => {
    const t = [...catalog.values()][0]!;
    const blocked = t.blocks.findIndex((b) => b === 1);
    expect(reachableFrom(t, [blocked % t.size.cols, Math.floor(blocked / t.size.cols)]).some((v) => v === 1)).toBe(false);
    expect(carLayout(t, cellTypes)).toBe(carLayout(t, cellTypes));
  });
});
