// The livery steering test (Devlin, 2026-12-20): on a first visit the stable hand asks you to walk the
// new horse over to the water trough. The horse faces one way up or down the screen and the trough is
// straight the other way, so the first keys you reach for show how you expect to steer: the key that
// points at the trough on screen means camera steering (direct reining), A or D to swing the horse
// round means heading steering (neck reining). W and the side arrows tell nothing, so they wait.
// Client-only: the pick reaches the sim as a logged `setSteering` command.

/** The two steering schemes the corral chooses between. */
export type SteeringPick = 'heading' | 'camera';

export interface SteeringTest {
  /** Where the trough stands, in world tiles. */
  trough: { x: number; y: number };
  /** Which way the trough is on screen from the horse. */
  troughKey: 'up' | 'down';
  /** The scene round you: the corral, its stable, hay and the stable hand (Devlin: "an actual scene that you spawn"). */
  livery: Livery;
}

/** A building of the livery, drawn like a town building of that kind (a box centred on x, y, its length along ux, uy). */
export interface LiveryBuilding { kind: 'stable' | 'haystack'; x: number; y: number; ux: number; uy: number; halfLength: number; halfWidth: number; heightTiles: number }

/**
 * The livery yard you start a first save in. View only for now: nothing in it blocks the horse (the
 * real one is the hideout stable, roadmap step 10a). World tiles throughout.
 */
export interface Livery {
  /** The corral's middle and half its side; its fence runs along the world axes. */
  centre: { x: number; y: number };
  half: number;
  /** Fence posts, and the rail runs between neighbouring posts (none across the gate). */
  posts: readonly { x: number; y: number }[];
  rails: readonly { x0: number; y0: number; x1: number; y1: number }[];
  /** The stable behind the corral and the hay bales by it. */
  buildings: readonly LiveryBuilding[];
  /** The stable hand: stands by the trough, facing the horse. */
  hand: { x: number; y: number; fx: number; fy: number };
  trough: { x: number; y: number };
}

/** Room left round the horse and the trough inside the fence, tiles. */
const CORRAL_MARGIN = 3;
/** Fence posts at most this far apart, tiles; the gate is this wide. */
const POST_GAP = 2, GATE_WIDTH = 3;

/**
 * Lay out the livery round the horse and the trough: a square corral along the world axes with the
 * two of them on its middle, a gate in the +x side, the stable just outside the -y side with hay
 * beside it, and the stable hand at the trough's side. In the iso view -y is the back right, so the
 * stable stands behind the corral and never hides the horse.
 */
export function layOutLivery(horse: { x: number; y: number }, trough: { x: number; y: number }): Livery {
  const cx = (horse.x + trough.x) / 2, cy = (horse.y + trough.y) / 2;
  const span = Math.max(Math.abs(trough.x - horse.x), Math.abs(trough.y - horse.y));
  const half = Math.ceil(span / 2 + CORRAL_MARGIN);
  const posts: { x: number; y: number }[] = [];
  const rails: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const steps = Math.ceil((2 * half) / POST_GAP);
  // Each side from corner to corner; the +x side leaves out the gate in its middle.
  const sides: [number, number, number, number][] = [
    [cx - half, cy - half, 1, 0], [cx + half, cy - half, 0, 1], [cx + half, cy + half, -1, 0], [cx - half, cy + half, 0, -1],
  ];
  for (const [sx, sy, ux, uy] of sides) {
    const gate = ux === 0 && uy === 1;
    // Distances along the side to put posts at: evenly spaced, and on the gate side a post either side
    // of the opening instead of any inside it.
    let at = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * 2 * half);
    if (gate) at = [...at.filter((a) => Math.abs(a - half) > GATE_WIDTH / 2 + 0.3), half - GATE_WIDTH / 2, half + GATE_WIDTH / 2].sort((a, b) => a - b);
    for (let i = 0; i < at.length; i++) {
      const a = at[i]!, p = { x: sx + ux * a, y: sy + uy * a };
      // The side's last post is the next side's first.
      if (i < at.length - 1) posts.push(p);
      const crossesGate = gate && at[i - 1] !== undefined && at[i - 1]! < half && a > half;
      if (i > 0 && !crossesGate) rails.push({ x0: sx + ux * at[i - 1]!, y0: sy + uy * at[i - 1]!, x1: p.x, y1: p.y });
    }
  }
  const buildings: LiveryBuilding[] = [
    { kind: 'stable', x: cx - half * 0.2, y: cy - half - 3, ux: 1, uy: 0, halfLength: 3.5, halfWidth: 2.2, heightTiles: 3 },
    { kind: 'haystack', x: cx + half * 0.6, y: cy - half - 1.6, ux: 1, uy: 0, halfLength: 0.9, halfWidth: 0.7, heightTiles: 1.2 },
    { kind: 'haystack', x: cx + half - 1.2, y: cy - half + 1.2, ux: 0, uy: 1, halfLength: 0.8, halfWidth: 0.6, heightTiles: 1 },
  ];
  // The hand stands a step to the side of the trough, looking back at the horse.
  const ax = trough.x - horse.x, ay = trough.y - horse.y, len = Math.hypot(ax, ay) || 1;
  const hx = trough.x - (ay / len) * 1.4 - (ax / len) * 0.3, hy = trough.y + (ax / len) * 1.4 - (ay / len) * 0.3;
  const fx = horse.x - hx, fy = horse.y - hy, fl = Math.hypot(fx, fy) || 1;
  return { centre: { x: cx, y: cy }, half, posts, rails, buildings, hand: { x: hx, y: hy, fx: fx / fl, fy: fy / fl }, trough: { ...trough } };
}

/**
 * Set up the corral for a horse at (x, y) heading (hx, hy). In the iso view up the screen is world
 * -x -y, so a heading with hx + hy <= 0 faces up the screen and the trough goes straight down it.
 * `screenDown` is a unit world direction for straight down the screen in the active view.
 */
export function setUpSteeringTest(horse: { x: number; y: number; hx: number; hy: number }, screenDown: [number, number], tiles: number): SteeringTest {
  const [dx, dy] = screenDown;
  // Whichever way the horse faces more: up the screen puts the trough below it, down puts it above.
  const facingUp = horse.hx * dx + horse.hy * dy <= 0;
  const s = facingUp ? 1 : -1;
  const trough = { x: horse.x + dx * tiles * s, y: horse.y + dy * tiles * s };
  return { trough, troughKey: facingUp ? 'down' : 'up', livery: layOutLivery(horse, trough) };
}

/** The keys that answer the test: the one pointing at the trough on screen, or A/D turning the horse. Null until one is pressed. */
export function classifySteering(held: ReadonlySet<string>, test: SteeringTest): SteeringPick | null {
  const toward = test.troughKey === 'down' ? ['KeyS', 'ArrowDown'] : ['KeyW', 'ArrowUp'];
  const camera = toward.some((k) => held.has(k));
  const heading = held.has('KeyA') || held.has('KeyD');
  // Both at once (S + A, say) points down-left on screen: still pointing, so camera.
  if (camera) return 'camera';
  return heading ? 'heading' : null;
}

/** Keys that ride or steer, held back from the horse until the test has its answer. */
export const RIDING_KEYS: ReadonlySet<string> = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'ControlRight']);

/** What the stable hand says. */
export const STABLE_HAND = {
  ask: 'Stable hand: "She\'s green yet. Walk her over to the water trough."',
  done: (pick: SteeringPick) => pick === 'camera'
    ? 'Stable hand: "She\'s taken to your hand: direct reined." Arrows or WASD steer, Ctrl rides.'
    : 'Stable hand: "She\'s taken to your hand: neck reined." A/D turn her, W/S for pace.',
};
