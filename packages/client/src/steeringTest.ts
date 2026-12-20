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
  return { trough: { x: horse.x + dx * tiles * s, y: horse.y + dy * tiles * s }, troughKey: facingUp ? 'down' : 'up' };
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
