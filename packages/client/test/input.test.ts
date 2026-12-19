import { describe, expect, it } from 'vitest';
import { actionFor, InputMapper, WALK_AXIS, worldDirToCar, type GameAction, type MapContext } from '../src/input';
import { keyDirToWorld, screenDirToWorld } from '../src/projection';

const snap = (held: string[], actions: GameAction[] = []) => ({ held: new Set(held), actions });
const iso = (over: Partial<MapContext> = {}): MapContext => ({
  steering: 'heading', aboard: false,
  // Aboard a car whose front points up-right on screen (world -y).
  keyDirToWorld, keyDirToCar: (dx, dy) => worldDirToCar(...keyDirToWorld(dx, dy), { ux: 0, uy: -1 }),
  commitTarget: () => null, switchTarget: () => null, carriedCount: () => 0, inventoryOpen: () => false, crouchMode: 'toggle', crouched: () => false, ...over,
});

describe('Shift: boost riding; C: crouch aboard', () => {
  it('both Shift keys are the boost and C is crouch', () => {
    expect(actionFor('ShiftLeft', true)).toBe('boost');
    expect(actionFor('ShiftRight', true)).toBe('boost');
    expect(actionFor('KeyC', false)).toBe('crouch');
    // Shift+H stays the alarm debug key.
    expect(actionFor('KeyH', true)).toBe('alarm');
  });

  it('riding, Shift boosts and holding C makes camp (stakes PR); aboard, Shift only runs and C toggles crouch from what the sim says', () => {
    const m = new InputMapper();
    expect(m.commands(snap(['ShiftLeft'], ['boost']), iso())).toEqual([{ type: 'boost' }]);
    expect(m.commands(snap(['KeyC'], ['crouch']), iso())).toEqual([{ type: 'camp', held: true }]);
    expect(m.commands(snap(['KeyC']), iso())).toEqual([]);
    expect(m.commands(snap([]), iso())).toEqual([{ type: 'camp', held: false }]);
    expect(m.commands(snap([], ['boost']), iso({ aboard: true }))).toEqual([]);
    expect(m.commands(snap([], ['crouch']), iso({ aboard: true }))).toEqual([{ type: 'crouch', on: true }]);
    expect(m.commands(snap([], ['crouch']), iso({ aboard: true, crouched: () => true }))).toEqual([{ type: 'crouch', on: false }]);
  });

  it('?crouch=hold crouches on the press and stands on the release', () => {
    const m = new InputMapper();
    const ctx = iso({ aboard: true, crouchMode: 'hold' });
    expect(m.commands(snap(['KeyC'], ['crouch']), ctx)).toEqual([{ type: 'crouch', on: true }]);
    expect(m.commands(snap(['KeyC']), ctx)).toEqual([]);
    expect(m.commands(snap([]), ctx)).toEqual([{ type: 'crouch', on: false }]);
  });
});

describe('E at a ladder', () => {
  it('aboard with a ladder in reach, E climbs instead of searching', () => {
    const m = new InputMapper();
    expect(m.commands(snap(['KeyE'], ['commit']), iso({ aboard: true, climbable: () => true }))).toEqual([{ type: 'climb' }]);
    expect(m.commands(snap([]), iso({ aboard: true, climbable: () => true }))).toEqual([{ type: 'interact', held: false }]);
    expect(m.commands(snap(['KeyE'], ['commit']), iso({ aboard: true, climbable: () => false }))).toEqual([{ type: 'interact', held: true }]);
  });
});

describe('input mapper', () => {
  it('heading steering: A/D steer and W/S throttle on move', () => {
    const m = new InputMapper();
    expect(m.commands(snap(['KeyW', 'KeyD']), iso())).toEqual([{ type: 'move', x: 127, y: -127 }]);
    // Unchanged intents send nothing.
    expect(m.commands(snap(['KeyW', 'KeyD']), iso())).toEqual([]);
    expect(m.commands(snap([]), iso())).toEqual([{ type: 'move', x: 0, y: 0 }]);
  });

  it('screen steering: arrows go through the iso view as a world direction', () => {
    const m = new InputMapper();
    const ctx = iso({ steering: 'screen' });
    // Right on screen is world (1, -1) / sqrt 2.
    expect(m.commands(snap(['ArrowRight']), ctx)).toEqual([{ type: 'steer', x: 90, y: -90 }]);
    // Up+right follows the tile axis that runs up-right on screen: world -y.
    expect(m.commands(snap(['ArrowRight', 'ArrowUp']), ctx)).toEqual([{ type: 'steer', x: 0, y: -127 }]);
    // A/D do nothing under screen steering; W still throttles.
    expect(m.commands(snap(['ArrowRight', 'ArrowUp', 'KeyA', 'KeyW']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }]);
  });

  it('snap steering: arrows or WASD face that way and holding rides on; two keys ride the screen diagonal', () => {
    const m = new InputMapper();
    const ctx = iso({ steering: 'snap', snapDiagonals: 'screen', keyDirToWorld: (dx, dy, d) => d === 'screen' ? screenDirToWorld(dx, dy) : keyDirToWorld(dx, dy) });
    // Up on screen is world (-1, -1) / sqrt 2, at full throttle.
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: -90 }]);
    // W is the same key; holding it sends nothing new.
    expect(m.commands(snap(['KeyW']), ctx)).toEqual([]);
    // Left + down is down-left on screen: world (1, 3) / sqrt 10.
    expect(m.commands(snap(['KeyA', 'ArrowDown']), ctx)).toEqual([{ type: 'steer', x: 40, y: 120 }]);
    // Opposite keys cancel; nothing held lets go of the throttle and keeps the heading.
    expect(m.commands(snap(['KeyA', 'KeyD']), ctx)).toEqual([{ type: 'move', x: 0, y: 0 }, { type: 'steer', x: 0, y: 0 }]);
    // Tile diagonals: up + right rides the tile edge (world -y), as screen steering does.
    expect(m.commands(snap(['ArrowUp', 'ArrowRight']), iso({ steering: 'snap', snapDiagonals: 'tile' }))).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: 0, y: -127 }]);
  });

  it('snap steering, release stop: letting go of one key holds the heading; a new press aims again', () => {
    const m = new InputMapper();
    const ctx = iso({ steering: 'snap', snapDiagonals: 'screen', snapRelease: 'stop', keyDirToWorld: (dx, dy, d) => d === 'screen' ? screenDirToWorld(dx, dy) : keyDirToWorld(dx, dy) });
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: -90 }]);
    // Tap right: aim up-right on screen.
    expect(m.commands(snap(['ArrowUp', 'ArrowRight']), ctx)).toEqual([{ type: 'steer', x: -40, y: -120 }]);
    // Let go of right: the turn stops where it got to (steer 0, 0) and up still rides on.
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([{ type: 'steer', x: 0, y: 0 }]);
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([]);
    // Letting go and pressing a different key (here W after nothing) aims straight up again.
    m.commands(snap([]), ctx);
    m.commands(snap(['ArrowLeft']), ctx);
    m.commands(snap([]), ctx);
    expect(m.commands(snap(['KeyW']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: -90 }]);
  });

  it('snap steering, repress keep: the same key again after letting go rides on; a different key aims', () => {
    const m = new InputMapper();
    const ctx = iso({ steering: 'snap', snapDiagonals: 'screen', snapRelease: 'stop', snapRepress: 'keep', keyDirToWorld: (dx, dy, d) => d === 'screen' ? screenDirToWorld(dx, dy) : keyDirToWorld(dx, dy) });
    m.commands(snap(['ArrowUp']), ctx);
    m.commands(snap(['ArrowUp', 'ArrowRight']), ctx);
    m.commands(snap(['ArrowUp']), ctx);
    // Let go to shed speed, then up again: throttle back on and the heading kept (no steer change).
    expect(m.commands(snap([]), ctx)).toEqual([{ type: 'move', x: 0, y: 0 }]);
    expect(m.commands(snap(['KeyW']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }]);
    // A different key aims; tapping the key you were riding with (up) stops that turn where it got to.
    m.commands(snap([]), ctx);
    expect(m.commands(snap(['ArrowLeft']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: 90 }]);
    expect(m.commands(snap(['ArrowLeft', 'ArrowUp']), ctx)).toEqual([{ type: 'steer', x: 0, y: 0 }]);
    expect(m.commands(snap(['ArrowLeft']), ctx)).toEqual([]);
    // Letting go of everything makes left the key you ride with; now up aims.
    m.commands(snap([]), ctx);
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: -90 }]);
  });

  it('snap steering: double-tapping the key you ride with aims straight that way', () => {
    const m = new InputMapper();
    const ctx = iso({ steering: 'snap', snapDiagonals: 'screen', snapRelease: 'stop', snapRepress: 'keep', snapDoubleTapTicks: 18, keyDirToWorld: (dx, dy, d) => d === 'screen' ? screenDirToWorld(dx, dy) : keyDirToWorld(dx, dy) });
    m.commands(snap(['ArrowUp']), ctx);
    m.commands(snap(['ArrowUp', 'ArrowRight']), ctx);
    m.commands(snap(['ArrowUp']), ctx);
    for (let i = 0; i < 30; i++) m.commands(snap([]), ctx);
    // One press after a while keeps the angle...
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }]);
    m.commands(snap([]), ctx);
    // ...and a second press soon after aims straight up.
    expect(m.commands(snap(['ArrowUp']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: -90 }]);
    // Up is the key you ride with; a double tap of left aims left and makes left that key at once.
    m.commands(snap([]), ctx);
    for (let i = 0; i < 30; i++) m.commands(snap([]), ctx);
    expect(m.commands(snap(['ArrowLeft']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: 90 }]);
    m.commands(snap(['ArrowLeft']), ctx);
    expect(m.commands(snap(['ArrowLeft', 'ArrowUp']), ctx)).toEqual([{ type: 'steer', x: 0, y: 0 }]); // up stops the turn
    m.commands(snap([]), ctx);
    expect(m.commands(snap(['ArrowLeft']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }, { type: 'steer', x: -90, y: 90 }]); // double tap
    m.commands(snap([]), ctx);
    for (let i = 0; i < 30; i++) m.commands(snap([]), ctx);
    // Left is now the key you ride with: pressed again it keeps the heading.
    expect(m.commands(snap(['ArrowLeft']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }]);
  });

  it('camera steering: arrows or WASD only steer toward that screen direction; let go keeps the heading; Ctrl rides', () => {
    const m = new InputMapper();
    const ctx = iso({ steering: 'camera', snapDiagonals: 'screen', snapGoKey: 'ControlLeft', keyDirToWorld: (dx, dy, d) => d === 'screen' ? screenDirToWorld(dx, dy) : keyDirToWorld(dx, dy) });
    // W steers up on screen without riding.
    expect(m.commands(snap(['KeyW']), ctx)).toEqual([{ type: 'steer', x: -90, y: -90 }]);
    // Let go: the turn stops where it got to.
    expect(m.commands(snap([]), ctx)).toEqual([{ type: 'steer', x: 0, y: 0 }]);
    // Either Ctrl rides forward on that heading.
    expect(m.commands(snap(['ControlRight']), ctx)).toEqual([{ type: 'move', x: 0, y: -127 }]);
    // A + S steers down-left on screen while riding.
    expect(m.commands(snap(['ControlLeft', 'KeyA', 'KeyS']), ctx)).toEqual([{ type: 'steer', x: 40, y: 120 }]);
    expect(m.commands(snap(['KeyA', 'KeyS']), ctx)).toEqual([{ type: 'move', x: 0, y: 0 }]);
  });

  it('aboard: WASD walk in the car frame at half axis, Shift runs', () => {
    const m = new InputMapper();
    const ctx = iso({ aboard: true });
    // Up-right on screen is this car's front, so W+D walks straight toward the front.
    expect(m.commands(snap(['KeyW', 'KeyD']), ctx)).toEqual([{ type: 'move', x: WALK_AXIS, y: 0 }]);
    // Down-right on screen is the car's right side.
    expect(m.commands(snap(['KeyS', 'KeyD', 'ShiftLeft']), ctx)).toEqual([{ type: 'move', x: 0, y: 127 }]);
  });

  it('commit asks the commit query: a target gets startRun, none gets interact for the reason', () => {
    const m = new InputMapper();
    // A tap (pressed and released between polls) is a press then a release.
    expect(m.commands(snap([], ['commit']), iso({ commitTarget: () => 'blank-1' }))).toEqual([{ type: 'startRun', trainId: 'blank-1' }, { type: 'interact', held: false }]);
    expect(m.commands(snap([], ['commit', 'jump', 'cancel', 'retry']), iso())).toEqual([
      { type: 'interact', held: true }, { type: 'interact', held: false }, { type: 'jump' }, { type: 'cancelRun' }, { type: 'quickRetry' },
    ]);
  });

  it('Tab asks the switch query: a target is named, none leaves the sim to say why', () => {
    const m = new InputMapper();
    expect(m.commands(snap([], ['switch']), iso({ switchTarget: () => 'blank-2' }))).toEqual([{ type: 'switchTrain', trainId: 'blank-2' }]);
    expect(m.commands(snap([], ['switch']), iso())).toEqual([{ type: 'switchTrain' }]);
  });

  it('aboard, holding E sends the hold and its release once each; X drops the last item', () => {
    const m = new InputMapper();
    const ctx = iso({ aboard: true, commitTarget: () => 'blank-1', carriedCount: () => 3 });
    expect(m.commands(snap(['KeyE'], ['commit']), ctx)).toEqual([{ type: 'interact', held: true }]);
    expect(m.commands(snap(['KeyE']), ctx)).toEqual([]);
    expect(m.commands(snap([]), ctx)).toEqual([{ type: 'interact', held: false }]);
    expect(m.commands(snap([], ['drop']), ctx)).toEqual([{ type: 'drop', slot: 2 }]);
  });

  it('number keys drop that item only while the inventory is open', () => {
    const m = new InputMapper();
    let open = false;
    const ctx = iso({ aboard: true, carriedCount: () => 3, inventoryOpen: () => open });
    expect(m.commands(snap([], ['slot1']), ctx)).toEqual([]);
    open = true;
    expect(m.commands(snap([], ['slot2', 'slot5']), ctx)).toEqual([{ type: 'drop', slot: 1 }]);
  });
});
