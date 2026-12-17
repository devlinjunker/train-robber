// Static drawing that sorts with moving things (hills, mesas, boulders, trees) lives in its own
// render group under everything that moves, so Pixi packs its geometry once instead of every
// frame: in the sorted objects container it was repacked whenever the horse or a car moved, which
// cost more than everything else in a frame. Where a static piece is in front of a moving thing
// and overlaps it on screen, a copy of the piece clipped to that thing's screen box is drawn in the
// sorted objects container, so it still covers the thing. Every static piece in front of the thing
// and over that box gets its copy, so the copies stack in the same order as the originals.
import { Graphics, GraphicsContext, Polygon, type Container } from 'pixi.js';

/**
 * What an unused copy's mask draws. Pixi draws a Graphics again once it stops being a mask, so a
 * mask still sharing a hole's context would show as a white disc (Devlin, PR #25 playtest).
 */
const NO_HOLE = new GraphicsContext();

/**
 * Something that moves: its sort depth and its box on screen, in iso pixels. `front`: the depth of
 * the front of its footprint, for a wide thing (a car slice) that sorts by its centre. Ground
 * pieces only cover it when they lie in front of that, not just in front of its centre.
 */
export interface Mover { zIndex: number; front?: number; minX: number; minY: number; maxX: number; maxY: number }

type Style = { color: number; alpha: number };
interface Shape { pts: number[]; closed: boolean; fill: Style | null; stroke: (Style & { width: number }) | null; minX: number; minY: number; maxX: number; maxY: number }
interface Static { g: Graphics; ground: boolean; shapes: Shape[] | null; minX: number; minY: number; maxX: number; maxY: number; order: number; seen: number; cells: number[] }

/** Shapes and their styles from a Graphics made of polygons and polylines. */
function shapesOf(g: Graphics): Shape[] {
  const out: Shape[] = [];
  for (const ins of g.context.instructions) {
    if (ins.action !== 'fill' && ins.action !== 'stroke') continue;
    const style = ins.data.style as { color: number; alpha: number; width?: number };
    for (const prim of ins.data.path.shapePath.shapePrimitives) {
      if (!(prim.shape instanceof Polygon)) continue;
      const pts = prim.shape.points;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        minX = Math.min(minX, pts[i]!); maxX = Math.max(maxX, pts[i]!);
        minY = Math.min(minY, pts[i + 1]!); maxY = Math.max(maxY, pts[i + 1]!);
      }
      const pad = ins.action === 'stroke' ? (style.width ?? 1) : 0;
      out.push({
        pts, closed: ins.action === 'fill' || prim.shape.closePath,
        fill: ins.action === 'fill' ? { color: style.color, alpha: style.alpha } : null,
        stroke: ins.action === 'stroke' ? { color: style.color, alpha: style.alpha, width: style.width ?? 1 } : null,
        minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad,
      });
    }
  }
  return out;
}

/** A polygon (flat x, y list) clipped to a box. */
export function clipPolygon(pts: readonly number[], x0: number, y0: number, x1: number, y1: number): number[] {
  let out = pts.slice();
  const edges: [(x: number, y: number) => number][] = [[(x) => x - x0], [(x) => x1 - x], [(_, y) => y - y0], [(_, y) => y1 - y]];
  for (const [d] of edges) {
    const input = out;
    out = [];
    const n = input.length / 2;
    for (let i = 0; i < n; i++) {
      const ax = input[i * 2]!, ay = input[i * 2 + 1]!, bx = input[((i + 1) % n) * 2]!, by = input[((i + 1) % n) * 2 + 1]!;
      const da = d(ax, ay), db = d(bx, by);
      if (da >= 0) out.push(ax, ay);
      if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push(ax + (bx - ax) * t, ay + (by - ay) * t); }
    }
    if (out.length < 6) return [];
  }
  return out;
}

/** A line segment clipped to a box (Liang–Barsky), or null when it misses. */
function clipSegment(ax: number, ay: number, bx: number, by: number, x0: number, y0: number, x1: number, y1: number): number[] | null {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]] as const) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; t0 = Math.max(t0, r); } else { if (r < t0) return null; t1 = Math.min(t1, r); }
  }
  return [ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1];
}

/** Screen cell size (iso pixels) for finding the pieces near a mover. */
const GRID = 256;
const cellKey = (cx: number, cy: number) => cy * 65_536 + cx;

export class Overdraw {
  private readonly statics = new Map<Graphics, Static>();
  /**
   * Every static piece by GRID-pixel cell of screen, so each mover only looks at pieces near it.
   * Pieces are filed once, when they are built, and whether one is on stage is asked as it is
   * found: filing the pieces on stage again after every cull took 5 to 30 ms on the open line.
   */
  private readonly grid = new Map<number, Static[]>();
  private stamp = 0;
  private added = 0;
  private readonly pool: { g: Graphics; mask: Graphics; masked: boolean }[] = [];

  /** Copies go in `objects`; masks for copies of holed pieces go in `masks`. */
  constructor(private readonly objects: Container, private readonly masks: Container) {}

  /**
   * Static pieces to copy where they cover a mover, in the order they should stack at the same
   * depth. `ground`: raised ground (iso/height.ts), which sorts by a tile's back corner and lies
   * low, so it only covers a mover standing wholly behind it.
   */
  add(gs: readonly Graphics[], ground = false): void {
    for (const g of gs) {
      const b = g.getLocalBounds();
      const s: Static = { g, ground, shapes: null, minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY, order: this.added++, seen: 0, cells: [] };
      this.statics.set(g, s);
      for (let cy = Math.floor(s.minY / GRID); cy <= Math.floor(s.maxY / GRID); cy++) {
        for (let cx = Math.floor(s.minX / GRID); cx <= Math.floor(s.maxX / GRID); cx++) {
          const k = cellKey(cx, cy), list = this.grid.get(k);
          if (list) list.push(s); else this.grid.set(k, [s]);
          s.cells.push(k);
        }
      }
    }
  }

  /** Forget static pieces (dropped when their region went far from the view). */
  remove(gs: readonly Graphics[]): void {
    const gone = new Set<Static>(), cells = new Set<number>();
    for (const g of gs) {
      const s = this.statics.get(g);
      if (!s) continue;
      this.statics.delete(g);
      gone.add(s);
      for (const k of s.cells) cells.add(k);
    }
    for (const k of cells) {
      const left = this.grid.get(k)!.filter((s) => !gone.has(s));
      if (left.length) this.grid.set(k, left); else this.grid.delete(k);
    }
  }

  /** Pieces on stage whose cells meet a mover's box, in the order they were added. */
  private near(m: Mover): Static[] {
    const out: Static[] = [], stamp = ++this.stamp;
    for (let cy = Math.floor(m.minY / GRID); cy <= Math.floor(m.maxY / GRID); cy++) {
      for (let cx = Math.floor(m.minX / GRID); cx <= Math.floor(m.maxX / GRID); cx++) {
        const list = this.grid.get(cellKey(cx, cy));
        if (!list) continue;
        for (const s of list) if (s.seen !== stamp && s.g.parent && s.g.visible) { s.seen = stamp; out.push(s); }
      }
    }
    return out.sort((a, b) => a.order - b.order);
  }

  /** Draw this frame's copies over the movers. */
  update(movers: readonly Mover[]): void {
    let used = 0;
    for (const m of movers) {
      for (const s of this.near(m)) {
        // A piece already in `objects` (a mesa piece with the hole cut in it) sorts there itself.
        // Raised ground beside a car (a mesa's foot by the track) sorts in front of the car's centre
        // but lies on the ground under its side: copied over the car, it cut a jagged strip of
        // ground into the car's lower wall (Devlin, PR #83 playtest).
        const behind = s.ground && m.front !== undefined ? m.front : m.zIndex;
        if (s.g.parent === this.objects || s.g.zIndex <= behind || s.maxX < m.minX || s.minX > m.maxX || s.maxY < m.minY || s.minY > m.maxY) continue;
        s.shapes ??= shapesOf(s.g);
        let slot = this.pool[used];
        if (!slot) {
          slot = { g: new Graphics(), mask: new Graphics(NO_HOLE), masked: false };
          slot.g.label = 'overdraw';
          this.pool.push(slot);
          this.objects.addChild(slot.g);
          this.masks.addChild(slot.mask);
        }
        used++;
        const g = slot.g;
        g.clear();
        g.visible = true;
        g.zIndex = s.g.zIndex;
        g.alpha = s.g.alpha;
        for (const sh of s.shapes) {
          if (sh.maxX < m.minX || sh.minX > m.maxX || sh.maxY < m.minY || sh.minY > m.maxY) continue;
          if (sh.fill) {
            const pts = clipPolygon(sh.pts, m.minX, m.minY, m.maxX, m.maxY);
            if (pts.length) g.poly(pts).fill(sh.fill);
          } else if (sh.stroke) {
            const n = sh.pts.length / 2, segs = sh.closed ? n : n - 1;
            for (let i = 0; i < segs; i++) {
              const j = (i + 1) % n;
              const c = clipSegment(sh.pts[i * 2]!, sh.pts[i * 2 + 1]!, sh.pts[j * 2]!, sh.pts[j * 2 + 1]!, m.minX, m.minY, m.maxX, m.maxY);
              if (c) g.moveTo(c[0]!, c[1]!).lineTo(c[2]!, c[3]!);
            }
            g.stroke(sh.stroke);
          }
        }
        // A piece with the hole cut through it (mesas, boulders) gets the same hole.
        const hole = s.g.mask as Graphics | undefined;
        if (hole) {
          if (slot.mask.context !== hole.context) slot.mask.context = hole.context;
          if (!slot.masked) { g.setMask({ mask: slot.mask, inverse: true }); slot.masked = true; }
        } else if (slot.masked) { g.mask = null; slot.mask.context = NO_HOLE; slot.masked = false; }
      }
    }
    for (let i = used; i < this.pool.length; i++) {
      const slot = this.pool[i]!;
      if (!slot.g.visible) continue;
      slot.g.visible = false;
      slot.g.clear();
      if (slot.masked) { slot.g.mask = null; slot.mask.context = NO_HOLE; slot.masked = false; }
    }
  }
}
