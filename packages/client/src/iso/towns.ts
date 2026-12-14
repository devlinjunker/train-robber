// Towns along an open line (G6): each town's buildings from its layout (MapDef.towns[].layout).
// Placeholder art like the rest of the iso view: flat-shaded boxes. Flat pieces (the dirt street and
// the platform) go in one static layer under everything; each building is its own piece that sorts
// with the horse, the player and the cars in `land`, so you can ride behind a saloon.
import { Graphics } from 'pixi.js';
import type { MapDef, TownBuilding } from '@train-robber/config';
import { trackAt } from '@train-robber/sim';
import { depthOf, isoX, isoY } from '../projection';
import { drawBox, isoPoly, shade, type Box } from './draw';

type Town = NonNullable<MapDef['towns']>[number];

/** Half a road's drawn width, tiles. */
const ROAD_HALF_WIDTH = 1.3;
/** Road dirt: darker than the sand around it, so it reads as a worn track. */
const ROAD = 0x9a7b50;
const DIRT = 0xb89a68, PLATFORM = 0x8a6a48, ROOF = 0x5d4636, SIGN = 0xe8d9a8;
/** The corral fence's two rails, bottom and top heights in tiles. */
const RAILS: readonly (readonly [number, number])[] = [[0.45, 0.6], [0.9, 1.05]];
const POST = 0x5a4026, BOARD = 0xc9a46a, LIMITS_BOARD = 0xf0ecd8, LIMITS_BAND = 0xa33a2a;
/** Height of a stretch sign's post, in tiles; the name label sits just above it. */
export const SIGN_TOP_Z = 2;
const WALLS: Record<TownBuilding['kind'], number> = {
  station: 0xa4572f, platform: PLATFORM, 'water-tower': 0x7a5a3a, house: 0xc9a46a, store: 0xb08850,
  saloon: 0x9c6b3e, church: 0xe6e0d0, stable: 0x8c5a32, shack: 0x8f7a5e, corral: 0x7a5a38,
  windmill: 0x8a7a66, cemetery: 0xd8d4c8, 'stock-pen': 0x6a4c30, haystack: 0xd9b75a, wagon: 0x7d5a3a,
};

/** A box for one building at ground height z, `inset` tiles smaller each side and between z0 and z1 above it. */
const boxOf = (b: TownBuilding, z: number, z0: number, z1: number, inset = 0, along = 0, out = 0): Box => ({
  x: b.x + b.ux * along - b.uy * out, y: b.y + b.uy * along + b.ux * out, ux: b.ux, uy: b.uy,
  halfLength: Math.max(0.05, b.halfLength - inset), halfWidth: Math.max(0.05, b.halfWidth - inset), z0: z + z0, z1: z + z1,
});

/** Draw boxes far to near, so nearer ones cover farther ones. */
function drawSorted(g: Graphics, parts: readonly [Box, number][]): void {
  for (const [box, color] of [...parts].sort((a, b) => depthOf(a[0].x, a[0].y) - depthOf(b[0].x, b[0].y))) drawBox(g, box, color);
}

/** One building: its walls, then what makes it read as that kind (a false front, a steeple, a tank). */
export function drawBuilding(g: Graphics, b: TownBuilding, town: Town, z: number): void {
  const wall = WALLS[b.kind], h = b.heightTiles;
  // Which way the building faces: toward the street through the town's middle.
  const nx = -b.uy, ny = b.ux;
  const face = (town.x - b.x) * nx + (town.y - b.y) * ny >= 0 ? 1 : -1;
  if (b.kind === 'water-tower') {
    const legs: [Box, number][] = [];
    for (const [a, o] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      legs.push([{ x: b.x + b.ux * a * b.halfLength * 0.7 + nx * o * b.halfWidth * 0.7, y: b.y + b.uy * a * b.halfLength * 0.7 + ny * o * b.halfWidth * 0.7, ux: b.ux, uy: b.uy, halfLength: 0.12, halfWidth: 0.12, z0: z, z1: z + h * 0.55 }, shade(wall, 0.8)]);
    }
    drawSorted(g, legs);
    drawBox(g, boxOf(b, z, h * 0.55, h * 0.95), wall);
    drawBox(g, boxOf(b, z, h * 0.95, h, -0.15), ROOF);
    return;
  }
  if (b.kind === 'platform') {
    drawBox(g, boxOf(b, z, 0, h), wall);
    return;
  }
  if (b.kind === 'windmill') {
    // A lattice tower (a thin tapering box), a vane wheel facing along the track and a tail behind it.
    const top = z + h;
    drawSorted(g, [
      [{ ...boxOf(b, z, 0, h * 0.85), halfLength: 0.5, halfWidth: 0.5 }, shade(wall, 0.85)],
      [{ ...boxOf(b, z, h * 0.85, h * 0.9), halfLength: 0.7, halfWidth: 0.7 }, wall],
    ]);
    drawBox(g, { x: b.x + b.ux * 0.6, y: b.y + b.uy * 0.6, ux: b.ux, uy: b.uy, halfLength: 0.06, halfWidth: 1.4, z0: top - 2.3, z1: top - 0.2 }, 0xe8e2d2);
    drawBox(g, { x: b.x - b.ux * 0.9, y: b.y - b.uy * 0.9, ux: b.ux, uy: b.uy, halfLength: 0.9, halfWidth: 0.05, z0: top - 1.4, z1: top - 0.9 }, wall);
    return;
  }
  if (b.kind === 'haystack') {
    drawBox(g, boxOf(b, z, 0, h * 0.7), wall);
    drawBox(g, boxOf(b, z, h * 0.7, h, 0.35), shade(wall, 1.08));
    return;
  }
  if (b.kind === 'wagon') {
    // A bed on four wheels, wheels as thin dark discs-in-boxes along each side.
    const parts: [Box, number][] = [];
    const nx2 = -b.uy, ny2 = b.ux;
    for (const a of [-1, 1]) for (const o of [-1, 1]) {
      parts.push([{ x: b.x + b.ux * a * b.halfLength * 0.7 + nx2 * o * b.halfWidth, y: b.y + b.uy * a * b.halfLength * 0.7 + ny2 * o * b.halfWidth, ux: b.ux, uy: b.uy, halfLength: 0.4, halfWidth: 0.06, z0: z, z1: z + 0.8 }, 0x3a2a1c]);
    }
    parts.push([boxOf(b, z, 0.55, h, 0.1), wall]);
    drawSorted(g, parts);
    return;
  }
  if (b.kind === 'cemetery') {
    // A low picket fence and rows of headstones, a cross at the head.
    const parts: [Box, number][] = [];
    const L = b.halfLength, W = b.halfWidth;
    const pt = (a: number, o: number) => ({ x: b.x + b.ux * a + nx * o, y: b.y + b.uy * a + ny * o });
    for (const o of [-W, W]) parts.push([{ ...pt(0, o), ux: b.ux, uy: b.uy, halfLength: L, halfWidth: 0.04, z0: z, z1: z + h * 0.8 }, wall]);
    for (const a of [-L, L]) parts.push([{ ...pt(a, 0), ux: b.ux, uy: b.uy, halfLength: 0.04, halfWidth: W, z0: z, z1: z + h * 0.8 }, wall]);
    for (const a of [-L * 0.6, -L * 0.2, L * 0.2, L * 0.6]) for (const o of [-W * 0.45, W * 0.45]) {
      parts.push([{ ...pt(a, o), ux: b.ux, uy: b.uy, halfLength: 0.12, halfWidth: 0.35, z0: z, z1: z + 0.7 }, 0x9a958a]);
    }
    parts.push([{ ...pt(-L * 0.9, 0), ux: b.ux, uy: b.uy, halfLength: 0.08, halfWidth: 0.08, z0: z, z1: z + 1.6 }, 0x5a4026]);
    parts.push([{ ...pt(-L * 0.9, 0), ux: b.ux, uy: b.uy, halfLength: 0.08, halfWidth: 0.45, z0: z + 1.1, z1: z + 1.25 }, 0x5a4026]);
    drawSorted(g, parts);
    return;
  }
  if (b.kind === 'corral' || b.kind === 'stock-pen') {
    // A rail fence round the lot (Devlin, PR #92 outskirts): a post at each corner and midway, two rails between.
    const parts: [Box, number][] = [];
    const L = b.halfLength, W = b.halfWidth;
    const pt = (a: number, o: number) => ({ x: b.x + b.ux * a + nx * o, y: b.y + b.uy * a + ny * o });
    for (const a of [-L, 0, L]) for (const o of [-W, W]) parts.push([{ ...pt(a, o), ux: b.ux, uy: b.uy, halfLength: 0.1, halfWidth: 0.1, z0: z, z1: z + h }, shade(wall, 0.85)]);
    // A stock pen: a gate in the middle of each long side, a little taller.
    if (b.kind === 'stock-pen') for (const o of [-W, W]) parts.push([{ ...pt(0, o), ux: b.ux, uy: b.uy, halfLength: 0.7, halfWidth: 0.08, z0: z, z1: z + h + 0.3 }, shade(wall, 1.15)]);
    for (const o of [-W, W]) for (const [z0, z1] of RAILS) parts.push([{ ...pt(0, o), ux: b.ux, uy: b.uy, halfLength: L, halfWidth: 0.05, z0: z + z0, z1: z + z1 }, wall]);
    for (const a of [-L, L]) for (const [z0, z1] of RAILS) parts.push([{ ...pt(a, 0), ux: b.ux, uy: b.uy, halfLength: 0.05, halfWidth: W, z0: z + z0, z1: z + z1 }, wall]);
    drawSorted(g, parts);
    return;
  }
  const parts: [Box, number][] = [[boxOf(b, z, 0, h), wall]];
  if (b.kind === 'store' || b.kind === 'saloon') {
    // A false front: a tall board on the street side.
    parts.push([{ ...boxOf(b, z, 0, h + 1.2), halfWidth: 0.12, x: b.x + nx * face * b.halfWidth, y: b.y + ny * face * b.halfWidth }, shade(wall, 1.05)]);
  }
  if (b.kind === 'station') {
    // A roof over the walls with eaves that reach toward the track.
    parts.push([{ ...boxOf(b, z, h, h + 0.25, -0.6), x: b.x - nx * face * 0.6, y: b.y - ny * face * 0.6, halfWidth: b.halfWidth + 1.2 }, ROOF]);
  } else if (b.kind !== 'store' && b.kind !== 'saloon') {
    parts.push([boxOf(b, z, h, h + 0.25, -0.2), ROOF]);
  }
  if (b.kind === 'church') {
    // A steeple at the street end.
    parts.push([{ x: b.x + nx * face * (b.halfWidth - 1.2), y: b.y + ny * face * (b.halfWidth - 1.2), ux: b.ux, uy: b.uy, halfLength: 0.9, halfWidth: 0.9, z0: z + h, z1: z + h + 3 }, wall]);
  }
  drawSorted(g, parts);
  if (b.kind === 'station') {
    // A name board along the platform side.
    const s = -face, w = b.halfWidth + 0.02;
    const p = (a: number): [number, number] => [b.x + b.ux * a + nx * s * w, b.y + b.uy * a + ny * s * w];
    if (nx * s + ny * s > 0) g.poly([...isoPoly([p(-2), p(2)], z + h - 0.9), ...isoPoly([p(2), p(-2)], z + h - 0.3)]).fill(SIGN);
  }
}

/** A town-limits sign: which town, near (before the platform) or far, where it stands, and the track there. */
export interface TownLimitSign { town: string; name: string; which: 'near' | 'far'; d: number; x: number; y: number; at: { x: number; y: number; tx: number; ty: number } }

/** Where the town-limits signs stand: on the town's side of the track, 4.5 tiles out, at each end of its limits. */
export function townLimitSigns(map: MapDef, limits: { before: number; after: number }): TownLimitSign[] {
  const out: TownLimitSign[] = [];
  for (const t of map.towns ?? []) {
    if (t.end || !t.layout.length) continue;
    const route = map.routes.find((r) => r.id === t.route);
    if (!route) continue;
    for (const [which, d] of [['near', t.d - limits.before], ['far', t.d + limits.after]] as const) {
      if (d < 0 || d > route.length) continue;
      const at = trackAt(route, d);
      out.push({ town: t.id, name: t.name, which, d, x: at.x - at.ty * 4.5 * t.side, y: at.y + at.tx * 4.5 * t.side, at });
    }
  }
  return out;
}

/**
 * Every town's flat pieces as one static layer (the street and the platforms), and each building as
 * its own Graphics with zIndex at its depth, for the sorted `land` layer. Towns off the ends of the
 * line have no layout and draw nothing.
 */
export function drawTowns(map: MapDef, surfaceZ: (x: number, y: number) => number = () => 0, signs = true, limits: { before: number; after: number } | null = null): { flat: Graphics; roads: Graphics; buildings: Graphics[] } {
  const flat = new Graphics();
  flat.label = 'iso-towns';
  // Roads lie on the ground under the rails and the trains (Devlin, PR #92: a train crossing a road
  // was drawn under it), so they get their own layer, which the scene puts under the track.
  const roadG = new Graphics();
  roadG.label = 'iso-town-roads';
  const buildings: Graphics[] = [];
  for (const t of map.towns ?? []) {
    if (!t.layout.length) continue;
    const z = surfaceZ(t.x, t.y);
    // Roads out to the outskirts (PR #92): dirt strips from lot to lot and in to the street, under the street.
    for (const road of t.roads ?? []) {
      for (let k = 1; k < road.length; k++) {
        const a = road[k - 1]!, b = road[k]!;
        const dx = b.x - a.x, dy = b.y - a.y, n = Math.sqrt(dx * dx + dy * dy) || 1;
        const px = (-dy / n) * ROAD_HALF_WIDTH, py = (dx / n) * ROAD_HALF_WIDTH;
        // Each end at its own ground height, so a road over a gentle rise follows it.
        const za = surfaceZ(a.x, a.y), zb = surfaceZ(b.x, b.y);
        roadG.poly([isoX(a.x + px, a.y + py), isoY(a.x + px, a.y + py, za), isoX(b.x + px, b.y + py), isoY(b.x + px, b.y + py, zb),
          isoX(b.x - px, b.y - py), isoY(b.x - px, b.y - py, zb), isoX(a.x - px, a.y - py), isoY(a.x - px, a.y - py, za)]).fill({ color: ROAD });
      }
      // Round the bends: a small square at each inner point.
      for (const q of road.slice(1, -1)) roadG.poly(isoPoly([[q.x - ROAD_HALF_WIDTH, q.y - ROAD_HALF_WIDTH], [q.x + ROAD_HALF_WIDTH, q.y - ROAD_HALF_WIDTH], [q.x + ROAD_HALF_WIDTH, q.y + ROAD_HALF_WIDTH], [q.x - ROAD_HALF_WIDTH, q.y + ROAD_HALF_WIDTH]], surfaceZ(q.x, q.y))).fill({ color: ROAD });
    }
    // The street: a dirt strip through the clearing, along the line.
    const along = t.layout[0]!;
    const L = t.radiusTiles * 0.85, W = 2.2;
    const nx = -along.uy, ny = along.ux;
    const c = (a: number, o: number): [number, number] => [t.x + along.ux * a + nx * o, t.y + along.uy * a + ny * o];
    flat.poly(isoPoly([c(-L, -W), c(L, -W), c(L, W), c(-L, W)], z)).fill({ color: DIRT, alpha: 0.85 });
    for (const b of t.layout) {
      if (b.kind === 'platform') { drawBuilding(flat, b, t, surfaceZ(b.x, b.y)); continue; }
      const g = new Graphics();
      g.label = `town-${t.id}-${b.kind}`;
      drawBuilding(g, b, t, z);
      g.zIndex = depthOf(b.x, b.y);
      buildings.push(g);
    }
  }
  // Stretch signs (G10a): one post and a board where each named stretch begins; the name is drawn
  // over it on screen (screenOverlay `signs`).
  for (const st of signs ? map.stretches ?? [] : []) {
    const { x, y } = st.sign, z = surfaceZ(x, y);
    drawBox(flat, { x, y, ux: 1, uy: 0, halfLength: 0.08, halfWidth: 0.08, z0: z, z1: z + SIGN_TOP_Z }, POST);
    drawBox(flat, { x, y, ux: 0.7071, uy: -0.7071, halfLength: 0.9, halfWidth: 0.05, z0: z + SIGN_TOP_Z - 0.7, z1: z + SIGN_TOP_Z }, BOARD);
  }
  // Town limits (town law): a white board with a red band on a post at each end, on the town's side
  // of the track, 4 tiles out. Lawmen step off at the far one.
  // Its name and "town limits" are drawn over it on screen (screenOverlay `signs`).
  for (const { x, y, at } of limits ? townLimitSigns(map, limits) : []) {
    const z = surfaceZ(x, y);
    drawBox(flat, { x, y, ux: 1, uy: 0, halfLength: 0.1, halfWidth: 0.1, z0: z, z1: z + SIGN_TOP_Z + 0.4 }, POST);
    drawBox(flat, { x, y, ux: at.tx, uy: at.ty, halfLength: 0.06, halfWidth: 1.1, z0: z + SIGN_TOP_Z - 0.6, z1: z + SIGN_TOP_Z + 0.4 }, LIMITS_BOARD);
    drawBox(flat, { x, y, ux: at.tx, uy: at.ty, halfLength: 0.07, halfWidth: 1.1, z0: z + SIGN_TOP_Z - 0.25, z1: z + SIGN_TOP_Z - 0.05 }, LIMITS_BAND);
  }
  return { flat, roads: roadG, buildings };
}
