// Guards for the views: where each one stands in the world, which way it looks, and its sight
// cone clipped by cells that block sight (faint by default; full with the debug overlay or ?cones=on). The sim decides what a
// guard sees; the cone is only a picture of the same rule.
import { carToWorld, fromTrain, guardsNearOpenings, guardTuning, lineOfSight, sightRange, sightReach, Space, spaceAt, toTrain, trainGrid, trainOpenings, worldToCar, type CarPose, type GuardAwareness, type SimConfig } from '@train-robber/sim';
import type { GuardPose } from './interp';

/** A guard placed in the world: position, unit facing and awareness. */
/** `heard`: the guard just heard the player (an ear shows over its head). `searching`: alert but lost you (a ? shows). */
/** `roof`: up on a roof (drawn on top of the car); `climb`: how far up a ladder, 0 to 1, or null. */
/** `remembers`: it went alert this run and remembers you (a red eye shows, unless ?remembers=off). `talking`: stopped to talk to another guard (a speech bubble shows). */
export interface GuardView { id: number; car: number; x: number; y: number; fx: number; fy: number; state: GuardAwareness; heard: boolean; searching: boolean; roof: boolean; climb: number | null; remembers: boolean; talking?: boolean; law?: boolean; /** Combat test: knocked out, lying on the floor. */ down?: boolean; /** Height of what it stands on, tiles, when not the ground or a car (a town platform). */ standZ?: number }

/** A sight cone as a fan of world points, the guard first. */
/** `roof`: a guard up on a roof, whose cone lies on the roofs (nothing blocks it up there). */
export interface ConeView { id: number; car: number; state: GuardAwareness; points: [number, number][]; faint: boolean; roof: boolean }

/** Rays per cone: enough that a doorway reads, few enough to redraw every frame. */
const CONE_RAYS = 18;

/** A car-frame direction in the world, for a car whose front points along (ux, uy): +x is toward the rear, +y toward the right. */
export function carDirToWorld(car: Pick<CarPose, 'ux' | 'uy'>, dx: number, dy: number): [number, number] {
  return [-(car.ux * dx + car.uy * dy), -car.uy * dx + car.ux * dy];
}

/** The run's guards in the world, on the train's cars as drawn this frame. */
export function guardsInWorld(guards: readonly GuardPose[], cars: readonly CarPose[], trainId: string, heard: (id: number) => boolean = () => false, searching: (id: number) => boolean = () => false, showMemory = true): GuardView[] {
  const out: GuardView[] = [];
  for (const g of guards) {
    const car = cars.find((c) => c.trainId === trainId && c.index === g.car);
    if (!car) continue;
    const at = carToWorld(car, g.x, g.y);
    const [fx, fy] = carDirToWorld(car, g.fx, g.fy);
    out.push({ id: g.id, car: g.car, x: at.x, y: at.y, fx, fy, state: g.state, heard: heard(g.id), searching: searching(g.id), roof: g.roof, climb: g.climb, remembers: showMemory && g.remembers, talking: !!g.talking, ...(g.law ? { law: true } : {}), ...(g.down ? { down: true } : {}) });
  }
  return out;
}

/** Guards on platforms between cars or the coupling are visible only nearby. */
export function platformGuardIds(grid: ReturnType<typeof trainGrid>, guards: readonly GuardPose[]): Set<number> {
  return new Set(guards.filter((g) => {
    if (g.roof || g.climb !== null) return false;
    const space = spaceAt(grid, toTrain(grid, g.car, g.x), g.y);
    return space === Space.Coupling || (space === Space.Platform && ((g.x < 0 && g.car > 0) || (g.x >= (grid.carCols[g.car] ?? 0) && g.car < grid.carCols.length - 1)));
  }).map((g) => g.id));
}

/** Platform guards are visible within `range` world tiles of the viewer. */
export function nearbyPlatformGuardIds(platformIds: ReadonlySet<number>, guards: readonly GuardView[], viewer: { x: number; y: number } | null, range: number): Set<number> {
  if (!viewer) return new Set();
  const rangeSquared = range * range;
  return new Set(guards.filter((g) => platformIds.has(g.id) && (g.x - viewer.x) ** 2 + (g.y - viewer.y) ** 2 <= rangeSquared).map((g) => g.id));
}

/** A nearby rider behind the caboose can see guards close to its rear door. */
export function cabooseRearPeek(config: SimConfig, templates: readonly string[], caboose: string | undefined, car: CarPose, horse: { x: number; y: number }, guards: readonly { id: number; lx: number; y: number }[]): number[] {
  const peek = config.values.boarding.doorPeek;
  if (!caboose || templates[templates.length - 1] !== caboose || car.index !== templates.length - 1 || peek.nearOpeningTiles <= 0) return [];
  const door = trainOpenings(config, templates).find((o) => o.car === car.index && o.side === 'rear');
  if (!door || worldToCar(car, horse.x, horse.y).x < door.x) return [];
  const at = carToWorld(car, door.x, door.y);
  if (Math.hypot(at.x - horse.x, at.y - horse.y) > peek.rangeTiles) return [];
  const grid = trainGrid(config, templates);
  const visible = guards.filter((g) => lineOfSight(grid, door.lx, door.y, g.lx, g.y));
  return guardsNearOpenings([door], peek.nearOpeningTiles, visible);
}

/**
 * Each guard's sight cone: rays across the cone, each stopped where a cell that blocks sight
 * starts (`sightReach`, the sim's own sampling), carried through the train's cars end to end. The
 * cone is the guard's real reach at run heat `heat`: its heat band and memory bonus (M6b).
 */
export function sightCones(config: SimConfig, templates: readonly string[], guards: readonly GuardPose[], cars: readonly CarPose[], trainId: string, faint = false, heat = 0): ConeView[] {
  const grid = trainGrid(config, templates);
  const ai = config.values.ai;
  const half = Math.acos(Math.max(-1, Math.min(1, ai.sight.coneCos)));
  const poseOf = (i: number) => cars.find((c) => c.trainId === trainId && c.index === i);
  const world = (lx: number, y: number): [number, number] | null => {
    const at = fromTrain(grid, lx);
    const car = poseOf(at.car);
    if (!car) return null;
    const p = carToWorld(car, at.x, y);
    return [p.x, p.y];
  };
  const out: ConeView[] = [];
  for (const g of guards) {
    // A knocked-out guard (combat test) sees nothing.
    if (g.down) continue;
    const lx = toTrain(grid, g.car, g.x);
    const origin = world(lx, g.y);
    if (!origin) continue;
    const base = Math.atan2(g.fy, g.fx);
    const points: [number, number][] = [origin];
    const bonus = guardTuning(config, heat, g.remembers).sightBonusTiles;
    for (let i = 0; i <= CONE_RAYS; i++) {
      const a = base - half + (2 * half * i) / CONE_RAYS;
      const dx = Math.cos(a), dy = Math.sin(a);
      // Up on a roof nothing is in the way (the sim checks range and cone only).
      // A talking guard sees only `ai.talk.sightScale` as far (the sim's own rule).
      const range = sightRange(grid, ai, lx, g.y, bonus) * (g.talking ? ai.talk.sightScale : 1);
      const r = g.roof ? config.values.outside.roof.guardSightTiles : sightReach(grid, lx, g.y, dx, dy, range);
      const p = world(lx + dx * r, g.y + dy * r);
      if (p) points.push(p);
    }
    out.push({ id: g.id, car: g.car, state: g.state, points, faint, roof: g.roof });
  }
  return out;
}

/** Colours by awareness: calm grey-white, suspicious amber, alert red. */
export const GUARD_STATE_COLOURS: Record<GuardAwareness, number> = { unaware: 0xe8e8e8, suspicious: 0xffb02e, alert: 0xff3b30 };
