import { describe, expect, it } from 'vitest';
import { Container, Graphics } from 'pixi.js';
import { clipPolygon, Overdraw } from '../src/iso/overdraw';

describe('clipPolygon', () => {
  it('keeps a polygon inside the box as it is', () => {
    expect(clipPolygon([1, 1, 3, 1, 3, 3], 0, 0, 10, 10)).toEqual([1, 1, 3, 1, 3, 3]);
  });
  it('cuts a polygon to the box', () => {
    const pts = clipPolygon([-5, -5, 5, -5, 5, 5, -5, 5], 0, 0, 10, 10);
    const xs = pts.filter((_, i) => i % 2 === 0), ys = pts.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBe(0); expect(Math.max(...xs)).toBe(5);
    expect(Math.min(...ys)).toBe(0); expect(Math.max(...ys)).toBe(5);
  });
  it('drops a polygon outside the box', () => {
    expect(clipPolygon([20, 20, 30, 20, 30, 30], 0, 0, 10, 10)).toEqual([]);
  });
});

describe('Overdraw', () => {
  const setup = (ground: boolean) => {
    const objects = new Container(), masks = new Container(), land = new Container();
    const g = new Graphics().poly([0, 0, 10, 0, 10, 10, 0, 10]).fill(0xc6a673);
    g.zIndex = 101;
    land.addChild(g);
    const od = new Overdraw(objects, masks);
    od.add([g], ground);
    od.refresh();
    const copies = () => objects.children.filter((c) => c.label === 'overdraw' && c.visible).length;
    return { od, copies };
  };
  const car = { zIndex: 100, front: 103, minX: -5, minY: -5, maxX: 5, maxY: 5 };

  it('copies a piece in front of a mover over it', () => {
    const { od, copies } = setup(false);
    od.update([car]);
    expect(copies()).toBe(1);
  });
  it('does not copy raised ground over a car that stands partly in front of it', () => {
    const { od, copies } = setup(true);
    od.update([car]);
    expect(copies()).toBe(0);
    od.update([{ ...car, front: 100.5 }]);
    expect(copies()).toBe(1);
  });
  it('still copies raised ground over a mover with no footprint depth', () => {
    const { od, copies } = setup(true);
    od.update([{ ...car, front: undefined }]);
    expect(copies()).toBe(1);
  });
});
