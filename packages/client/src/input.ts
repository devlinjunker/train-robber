// Keyboard input: a source that only reports key state, and a mapper that turns that state
// into this tick's commands. The mapper asks the active view how screen directions map into
// the world (and into a car's frame aboard), so the sim never sees the screen.
import type { Command, Steering } from '@train-robber/sim';

/** One-shot actions, queued on key press. Game actions go to the sim; view actions stay in the client. */
/** 1 to 9 drop that item from the open inventory (I). */
export type SlotAction = `slot${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`;
export type GameAction = 'commit' | 'jump' | 'cancel' | 'retry' | 'switch' | 'drop' | 'heat' | 'alarm' | 'endDay' | 'boost' | 'crouch' | 'cashOut' | SlotAction;
export type ViewAction = 'zoomIn' | 'zoomOut' | 'toggleView' | 'toggleMapOverlay' | 'toggleZones' | 'toggleDebug' | 'toggleMinimap' | 'toggleInventory' | 'exportLogs' | 'addNote' | 'toggleMute' | 'cycleGraphics' | 'toggleFrameCap' | 'tickets';
export type Action = GameAction | ViewAction;

/** Bindings live in the client, not sim config. */
export const BINDINGS: Readonly<Record<string, Action>> = {
  // dev-only: merge Esc (cancel run, banks nothing) into cash-out; dev flag R (quick retry). See docs/before-release.md.
  KeyE: 'commit', Space: 'jump', Escape: 'cancel', KeyR: 'retry', Tab: 'switch', KeyX: 'drop',
  // Shift: the horse boost (handlingModel arcade-boost) when riding; aboard it is held to run instead.
  // C: crouch aboard. F: whistle for the horse aboard (M4), cash out on the horse mid-run.
  ShiftLeft: 'boost', ShiftRight: 'boost', KeyC: 'crouch', KeyF: 'cashOut',
  // dev-only: dev flag V (top-down view), O (map overlay), B (boarding circles), ` (debug readout), L (export logs), N (note); remove M (minimap) from release.
  KeyQ: 'zoomOut', Minus: 'zoomOut', KeyZ: 'zoomIn', Equal: 'zoomIn',
  KeyV: 'toggleView', KeyO: 'toggleMapOverlay', KeyB: 'toggleZones', KeyM: 'toggleMinimap', Backquote: 'toggleDebug', KeyL: 'exportLogs', KeyN: 'addNote',
  // dev-only: dev flag H / Shift+H; options menu U (mute), G (graphics level).
  // Playtest debug: H raises heat by a step, Shift+H raises an alarm's worth (see actionFor).
  KeyH: 'heat', KeyU: 'toggleMute', KeyG: 'cycleGraphics',
  // J: the 30 fps frame cap when zoomed out (not J: Shift boosts the horse; Devlin, PR #83).
  KeyJ: 'toggleFrameCap', // dev-only: options menu (30 fps cap)
  // Playtest debug (M6b): K ends the day off a run (full health, day + 1, wanted decay).
  KeyK: 'endDay', // dev-only: dev flag (real day ends: camp, stage home, dusk)
  // T at a town (camp on a map with no towns): the tickets out of the territory (roguelite life).
  KeyT: 'tickets',
  // I shows what you carry; with it open, 1 to 9 drop that item.
  KeyI: 'toggleInventory',
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`Digit${i + 1}`, `slot${i + 1}` as SlotAction])),
};
const SLOT_ACTIONS = Array.from({ length: 9 }, (_, i) => `slot${i + 1}` as SlotAction);
const GAME_ACTIONS = new Set<Action>(['commit', 'jump', 'cancel', 'retry', 'switch', 'drop', 'heat', 'alarm', 'endDay', 'boost', 'crouch', 'cashOut', ...SLOT_ACTIONS]);

/** The action a key press means; Shift+H is the alarm debug key. */
export function actionFor(code: string, shift: boolean): Action | undefined {
  return code === 'KeyH' && shift ? 'alarm' : BINDINGS[code];
}
// Tab would move focus off the canvas.
const CTRL_STEER = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const NO_SCROLL = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);

export interface InputSnapshot {
  held: ReadonlySet<string>;
  /** Game actions pressed since the last poll, in order. */
  actions: GameAction[];
}

/** Where input sources listen: the window in the game, a stand-in in tests. */
export type InputTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

/** Reports held keys and queues pressed actions; no game logic. View actions go to `onView`. */
export class KeyboardSource {
  private readonly held = new Set<string>();
  private queued: GameAction[] = [];
  private readonly listeners: [string, (e: KeyboardEvent) => void][];

  constructor(onView: (a: ViewAction) => void, private readonly target: InputTarget = window) {
    this.listeners = [
      ['keydown', (e) => {
        this.held.add(e.code);
        if (NO_SCROLL.has(e.code)) e.preventDefault();
        // Ctrl is the snap steering go key: keep Ctrl+S/D/A from saving, bookmarking or selecting.
        // (The browser keeps Ctrl+W, which closes the tab on Windows and Linux.)
        if (e.ctrlKey && CTRL_STEER.has(e.code)) e.preventDefault();
        const a = actionFor(e.code, e.shiftKey);
        if (!a || e.repeat) return;
        if (GAME_ACTIONS.has(a)) this.queued.push(a as GameAction);
        else onView(a as ViewAction);
      }],
      ['keyup', (e) => this.held.delete(e.code)],
      // A key released while the window is unfocused never sends keyup.
      ['blur', () => this.held.clear()],
    ];
    for (const [type, fn] of this.listeners) target.addEventListener(type, fn as EventListener);
  }

  /** Forget held keys, e.g. after a modal dialog swallowed their keyup. */
  release(): void { this.held.clear(); }

  poll(): InputSnapshot {
    const actions = this.queued;
    this.queued = [];
    return { held: this.held, actions };
  }

  /** Stop listening. */
  dispose(): void {
    for (const [type, fn] of this.listeners) this.target.removeEventListener(type, fn as EventListener);
    this.held.clear();
    this.queued = [];
  }
}

/**
 * The mouse wheel (or a touchpad's two-finger scroll) as zoom steps: `onZoom(1)` to zoom in,
 * `onZoom(-1)` to zoom out. A view action only, like the zoom keys; it never reaches the sim.
 */
export class WheelSource {
  private readonly fn = (e: WheelEvent) => this.onZoom(e.deltaY > 0 ? -1 : 1);
  constructor(private readonly onZoom: (dir: 1 | -1) => void, private readonly target: InputTarget = window) {
    target.addEventListener('wheel', this.fn as EventListener, { passive: true });
  }
  /** Stop listening. */
  dispose(): void { this.target.removeEventListener('wheel', this.fn as EventListener); }
}

/** What the mapper needs to know about the game and the active view this tick. */
export interface MapContext {
  steering: Steering;
  aboard: boolean;
  /** A key direction on screen as a unit world direction, as the active view draws the world. */
  keyDirToWorld(dx: number, dy: number, diagonals?: 'tile' | 'screen'): [number, number];
  /** Snap steering: whether two keys ride the screen diagonal or the tile edge (`horse.snap.diagonals`). Tile when absent. */
  snapDiagonals?: 'tile' | 'screen';
  /** Snap steering: letting go of one of several keys stops the turn (`stop`) or turns toward the rest (`snap`, `horse.snap.release`). Snap when absent. */
  snapRelease?: 'stop' | 'snap';
  /** Snap steering: pressing the same keys again after letting go keeps the heading (`keep`) or aims again (`aim`, `horse.snap.repress`). Aim when absent. */
  snapRepress?: 'keep' | 'aim';
  /** Snap steering: two presses of the key you ride with this many ticks apart or fewer aim straight again (`horse.snap.doubleTapSec`). Off when absent. */
  snapDoubleTapTicks?: number;
  /** Camera steering: the go key that rides forward, as a KeyboardEvent code (`horse.snap.goKey`). ControlLeft when absent. */
  snapGoKey?: string;
  /**
   * Aboard: a key direction on screen as a unit direction in the car's frame, [toward the front,
   * toward the right side], as the active view draws the car. Null when not aboard.
   */
  keyDirToCar(dx: number, dy: number): [number, number] | null;
  /** The commit query's answer: the train E would commit to, if any. */
  commitTarget(): string | null;
  /** The switch query's answer: the train Tab would move the run to, if any. */
  switchTarget(): string | null;
  /** How many items the player carries; X drops the last one picked up. */
  carriedCount(): number;
  /** Whether the inventory panel (I) is open, so number keys drop items. */
  inventoryOpen(): boolean;
  /** Aboard, C crouches: `toggle` flips it on each press, `hold` crouches while C is held (?crouch=). */
  crouchMode: 'toggle' | 'hold';
  /** Whether the sim has the player crouched now. */
  crouched(): boolean;
  /** Aboard, whether a ladder is in reach, so E climbs it instead of searching (sneaking PR 3). */
  climbable?(): boolean;
}

/**
 * A unit world direction in a car's frame, [toward the front, toward the right side], for a car
 * whose front points along (ux, uy). Right of travel is (-uy, ux), as in the sim's car poses.
 */
export function worldDirToCar(wx: number, wy: number, car: { ux: number; uy: number }): [number, number] {
  return [wx * car.ux + wy * car.uy, wy * car.ux - wx * car.uy];
}

/** Walking aboard uses half the move axis, so half of `player.speedTilesPerSec`; Shift runs at full. */
export const WALK_AXIS = 64;
const FULL = 127;

const q = (v: number) => Math.round(Math.max(-FULL, Math.min(FULL, v))) || 0; // never -0

/** Whether the go key is held; a Left/Right key also takes its other-side twin (ControlLeft takes ControlRight). */
function goHeld(k: ReadonlySet<string>, code: string): boolean {
  if (k.has(code)) return true;
  const twin = code.endsWith('Left') ? `${code.slice(0, -4)}Right` : code.endsWith('Right') ? `${code.slice(0, -5)}Left` : null;
  return twin !== null && k.has(twin);
}

export class InputMapper {
  private lastMove = { x: 0, y: 0 };
  private lastSteer = { x: 0, y: 0 };
  private eDown = false;
  private cDown = false;
  private campDown = false;
  /** Snap steering: the screen directions held last tick (up, down, left, right), and whether a release is holding the heading. */
  private snapHeld = [false, false, false, false];
  private snapHolding = false;
  /** Snap steering: the keys you were riding with, held when everything was last let go. */
  private snapLast = [false, false, false, false];
  /** Snap steering: the tick each direction was last pressed, for the double tap; `commands` runs once a tick. */
  private snapPressedAt = [-Infinity, -Infinity, -Infinity, -Infinity];
  private tick = 0;

  /** Commands for one tick. Intents are only sent when they change, which keeps the log small. */
  commands(snap: InputSnapshot, ctx: MapContext): Command[] {
    this.tick += 1;
    const k = snap.held;
    const axis = (pos: string, neg: string) => (k.has(pos) ? 1 : 0) - (k.has(neg) ? 1 : 0);
    let x = 0, y = 0, sx = 0, sy = 0;
    if (ctx.aboard) {
      // WASD walk screen-relative in both steering variants, turned into the car's frame.
      const dir = ctx.keyDirToCar(axis('KeyD', 'KeyA'), axis('KeyS', 'KeyW'));
      if (dir) {
        const scale = k.has('ShiftLeft') || k.has('ShiftRight') ? FULL : WALK_AXIS;
        x = q(dir[0] * scale); y = q(dir[1] * scale);
      }
    } else {
      // W/S throttle in both variants. Heading-relative: A/D turn the horse. Screen-relative:
      // the arrows give a screen direction, sent as the world direction the horse turns to face.
      // dev-only: options menu (steering picker: heading, screen, snap, camera); see docs/before-release.md.
      if (ctx.steering === 'snap' || ctx.steering === 'camera') {
        // Snap: arrows or WASD face the horse that way on screen, and holding any of them rides on.
        // Nothing held lets go of the throttle (what that does is the throttle model's).
        const held = [k.has('ArrowUp') || k.has('KeyW'), k.has('ArrowDown') || k.has('KeyS'), k.has('ArrowLeft') || k.has('KeyA'), k.has('ArrowRight') || k.has('KeyD')];
        if (ctx.steering === 'camera') {
          // Go key: the direction keys only steer. Held, the horse turns toward that way on screen;
          // nothing held keeps the heading it reached (steer 0, 0). The go key alone is the throttle.
          const dx = (held[3] ? 1 : 0) - (held[2] ? 1 : 0), dy = (held[1] ? 1 : 0) - (held[0] ? 1 : 0);
          const [wx, wy] = ctx.keyDirToWorld(dx, dy, ctx.snapDiagonals ?? 'tile');
          sx = q(wx * FULL); sy = q(wy * FULL);
          y = goHeld(k, ctx.snapGoKey ?? 'ControlLeft') ? -FULL : 0;
        } else {
        const pressed = held.some((h, i) => h && !this.snapHeld[i]);
        const released = held.some((h, i) => !h && this.snapHeld[i]);
        const any = held.some(Boolean);
        // Release `stop`: letting go of one key while others are held keeps the heading where the turn
        // got to (steer 0, 0), so a short tap of a second key sets an in-between angle. A new press aims again.
        // Repress `keep`: the keys you were riding with (held when you last let go of everything)
        // keep the heading when pressed again, and stop a turn another key started. Any other key aims.
        const wasNone = !this.snapHeld.some(Boolean);
        const fresh = held.map((h, i) => h && !this.snapHeld[i]);
        // A double tap of any key aims straight that way and makes it the key you ride with at once.
        const doubleTap = fresh.some((f, i) => f && this.tick - this.snapPressedAt[i]! <= (ctx.snapDoubleTapTicks ?? 0));
        fresh.forEach((f, i) => { if (f) this.snapPressedAt[i] = this.tick; });
        const resume = ctx.snapRepress === 'keep' && pressed && !doubleTap && fresh.every((f, i) => !f || this.snapLast[i]);
        if (resume) this.snapHolding = true;
        else if (pressed || !any) this.snapHolding = false;
        else if (released && ctx.snapRelease === 'stop') this.snapHolding = true;
        if (!any && !wasNone) this.snapLast = this.snapHeld;
        if (doubleTap && ctx.snapRepress === 'keep') this.snapLast = held;
        this.snapHeld = held;
        const dx = (held[3] ? 1 : 0) - (held[2] ? 1 : 0), dy = (held[1] ? 1 : 0) - (held[0] ? 1 : 0);
        if (!this.snapHolding) {
          const [wx, wy] = ctx.keyDirToWorld(dx, dy, ctx.snapDiagonals ?? 'tile');
          sx = q(wx * FULL); sy = q(wy * FULL);
        }
        y = any && (dx || dy || this.snapHolding) ? -FULL : 0;
        }
      } else y = axis('KeyS', 'KeyW') * FULL;
      if (ctx.steering === 'heading') x = axis('KeyD', 'KeyA') * FULL;
      else if (ctx.steering === 'screen') {
        const [wx, wy] = ctx.keyDirToWorld(axis('ArrowRight', 'ArrowLeft'), axis('ArrowDown', 'ArrowUp'));
        sx = q(wx * FULL); sy = q(wy * FULL);
      }
    }
    const out: Command[] = [];
    if (x !== this.lastMove.x || y !== this.lastMove.y) out.push({ type: 'move', x, y });
    if (sx !== this.lastSteer.x || sy !== this.lastSteer.y) out.push({ type: 'steer', x: sx, y: sy });
    this.lastMove = { x, y }; this.lastSteer = { x: sx, y: sy };
    // E: a press commits while riding (or searches aboard) and a release ends the hold, so the sim
    // always knows whether E is held. A tap shorter than a tick still arrives as a queued press.
    const eHeld = k.has('KeyE');
    if (!this.eDown && (eHeld || snap.actions.includes('commit'))) {
      this.eDown = true;
      // Riding, ask the sim which train, if any, can be committed; with none, interact gets the reason.
      // Aboard at a ladder, E climbs it.
      const target = ctx.aboard ? null : ctx.commitTarget();
      if (ctx.aboard && ctx.climbable?.()) out.push({ type: 'climb' });
      else out.push(target ? { type: 'startRun', trainId: target } : { type: 'interact', held: true });
    }
    if (this.eDown && !eHeld) { this.eDown = false; out.push({ type: 'interact', held: false }); }
    // C aboard crouches. Held mode sends the press and the release, like E; toggle flips on each press.
    if (ctx.aboard && ctx.crouchMode === 'hold') {
      const cHeld = k.has('KeyC');
      if (!this.cDown && (cHeld || snap.actions.includes('crouch'))) { this.cDown = true; out.push({ type: 'crouch', on: true }); }
      if (this.cDown && !cHeld) { this.cDown = false; out.push({ type: 'crouch', on: false }); }
    } else this.cDown = false;
    // C held on the horse makes camp (stakes PR): the press and the release, like E.
    if (!ctx.aboard) {
      const cHeld = k.has('KeyC');
      if (!this.campDown && (cHeld || snap.actions.includes('crouch'))) { this.campDown = true; out.push({ type: 'camp', held: true }); }
      if (this.campDown && !cHeld) { this.campDown = false; out.push({ type: 'camp', held: false }); }
    } else if (this.campDown) { this.campDown = false; out.push({ type: 'camp', held: false }); }
    for (const a of snap.actions) {
      if (a === 'commit') continue;
      if (a === 'jump') out.push({ type: 'jump' });
      else if (a === 'cancel') out.push({ type: 'cancelRun' });
      else if (a === 'switch') {
        // Name the train the prompt showed; with none, the sim says why.
        const target = ctx.switchTarget();
        out.push(target ? { type: 'switchTrain', trainId: target } : { type: 'switchTrain' });
      }
      else if (a === 'heat') out.push({ type: 'debugHeat' });
      else if (a === 'alarm') out.push({ type: 'debugHeat', source: 'alarmRaised' });
      else if (a === 'endDay') out.push({ type: 'endDay' });
      // Shift boosts only on the horse (aboard it runs); C only crouches aboard.
      else if (a === 'boost') { if (!ctx.aboard) out.push({ type: 'boost' }); }
      else if (a === 'crouch') {
        if (ctx.aboard && ctx.crouchMode === 'toggle') out.push({ type: 'crouch', on: !ctx.crouched() });
      } else if (a === 'cashOut') {
        // F: aboard it whistles for the horse (M4); on the horse mid-run it cashes out.
        out.push(ctx.aboard ? { type: 'whistle' } : { type: 'cashOut' });
      }
      else if (a === 'drop') out.push({ type: 'drop', slot: Math.max(0, ctx.carriedCount() - 1) });
      else if (a.startsWith('slot')) {
        // Number keys only drop while the inventory is open, and only an item that is there.
        const slot = Number(a.slice(4)) - 1;
        if (ctx.inventoryOpen() && slot < ctx.carriedCount()) out.push({ type: 'drop', slot });
      }
      else if (a === 'retry') out.push({ type: 'quickRetry' });
    }
    return out;
  }
}
