// The combat test (preset combat-test): the player's revolver, knock-outs, guards who shoot back.
import { describe, it, expect } from 'vitest';
import { createSim, entryPointWorld, guardsMayShoot, type Command, type GameState, type Sim, type SimConfig, type SimEvent } from '../src';
import { asciiCar, COMBAT_ON, TEST_CARS, TEST_MAIL_TRAIN, testConfig, testMap } from './fixtures';

type Values = SimConfig['values'];

// Rows 1-2: a window column at x 8; rows 3-4: a wall there. A crate pair at x 5 on row 4.
const SHOOT_CAR = asciiCar('guarded', ['#######DD#######', '#.......W......#', 'D.......W......D', 'D.......#......D', '#....C..#......#', '#######DD#######'], {
  entryPoints: [{ id: 'side-left', side: 'left', cell: [8, 0] }, { id: 'side-right', side: 'right', cell: [8, 5] }, { id: 'front', side: 'front', cell: [0, 2] }, { id: 'rear', side: 'rear', cell: [15, 2] }],
  guardSpawns: [{ cell: [12, 1], facing: 'right' }],
});

function config(combat: Partial<Values['combat']> = {}, more: Partial<Omit<Values, 'horse'>> = {}): SimConfig {
  const base = testConfig();
  return testConfig({}, 'combat01', {
    carTemplates: { ...TEST_CARS, 'shoot-car': SHOOT_CAR },
    trains: { ...base.values.trains, mail: { ...TEST_MAIL_TRAIN, carType: 'guarded', layouts: ['shoot-car'], carCount: 1, loot: undefined, guards: { base: 1 } } },
    trainMix: { ...base.values.trainMix, mailTrain: 'mail' },
    combat: { ...COMBAT_ON, ...combat },
    ...more,
  });
}

const SPAWN = { x: 116, y: 22 };
const map = testMap(undefined, SPAWN);
const S = (sim: Sim) => sim.state as GameState;
const step = (sim: Sim, ...commands: Command[]) => sim.step([{ player: 1, commands }]).events;
const steps = (sim: Sim, n: number, ...commands: Command[]) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...step(sim, ...commands)); return ev; };
const ofType = <T extends SimEvent['type']>(ev: SimEvent[], type: T) => ev.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);

/** Committed and boarded car 1, then standing at (x, y) of it, the guard at (gx, gy) looking away (toward the rear). */
function aboardAt(cfg: SimConfig, x: number, y: number, gx = 12.5, gy = 1.5, seed = 'combat'): Sim {
  const sim = createSim({ config: cfg, map, seed, playerIds: [1] });
  S(sim).world.trains[0]!.d = 100;
  step(sim, { type: 'startRun', trainId: S(sim).world.trains[0]!.id });
  const car = sim.cars()[1]!;
  const ep = entryPointWorld(car, { side: 'left', along: car.halfLength - 8.5 });
  Object.assign(S(sim).world.horses[0]!, { x: ep.x + car.uy, y: ep.y - car.ux, hx: car.ux, hy: car.uy, speed: 9, cruiseTarget: 9 });
  step(sim);
  const rp = S(sim).run!.players[1]!;
  rp.meter.zoneCentre = 0.5;
  rp.meter.phase = 0.25;
  step(sim, { type: 'jump' });
  expect(S(sim).run!.phase).toBe('aboard');
  rp.stumbleTicks = 0;
  const p = S(sim).players[0]!;
  p.placement = { ...p.placement, x, y };
  Object.assign(S(sim).run!.guards[0]!, { car: 1, x: gx, y: gy, fx: 1, fy: 0, patrol: null, rounds: null });
  return sim;
}

describe('the revolver', () => {
  it('is loaded at commit with combat on, and absent with it off', () => {
    const sim = aboardAt(config(), 3, 1.5);
    expect(S(sim).run!.players[1]!.gun).toEqual({ hand: 'revolver', drawTicks: 0, rounds: 6, gapTicks: 0, reloadTicks: 0, fired: 0, hits: 0 });
    const off = aboardAt(config({ enabled: false }), 3, 1.5);
    expect(S(off).run!.players[1]!.gun).toBeUndefined();
    expect(ofType(step(off, { type: 'fire', x: 10, y: 1.5 }), 'CommandRejected')[0]?.reason).toBe('disabled');
    expect(S(off).run!.shots).toBeUndefined();
  });

  it('beyond earshot, the rest of the train remembers you, and comes as restOfTrain says', () => {
    const far = (respond: Values['combat']['shot']['restOfTrain']['respond'], remember = true) => {
      const base = testConfig().values.ai;
      const sim = aboardAt(config({ shot: { ...COMBAT_ON.shot, hearTiles: 2, restOfTrain: { remember, respond } } }, { ai: { ...base, guardMemory: { ...base.guardMemory, enabled: true } } }), 3, 1.5);
      const ev = step(sim, { type: 'fire', x: 3, y: 4.5 });
      return { g: S(sim).run!.guards[0]!, ev };
    };
    const stay = far('none');
    expect(stay.g.state).toBe('unaware');
    expect(stay.g.remembers).toBe(true);
    expect(far('none', false).g.remembers).toBeFalsy();
    const sus = far('suspicious');
    expect(sus.g.state).toBe('suspicious');
    expect(ofType(sus.ev, 'GuardStateChanged')[0]).toMatchObject({ to: 'suspicious', cause: 'noise' });
    expect(sus.g.lastKnown).toMatchObject({ car: 1, x: 3, y: 1.5 });
    expect(far('alert').g.state).toBe('alert');
  });

  it('the item wheel: rocks in hand by default, the revolver takes drawSec to draw, and rocks throw only in hand', () => {
    const sim = aboardAt(config({ player: { ...COMBAT_ON.player, startHand: 'rock', drawTicks: 48 } }), 3, 1.5);
    const gun = S(sim).run!.players[1]!.gun!;
    expect(gun.hand).toBe('rock');
    expect(ofType(step(sim, { type: 'fire', x: 10, y: 1.5 }), 'CommandRejected')[0]?.reason).toBe('not in hand');
    expect(ofType(step(sim, { type: 'equip', item: 'revolver' }), 'ItemEquipped')[0]).toMatchObject({ item: 'revolver' });
    expect(ofType(step(sim, { type: 'fire', x: 10, y: 1.5 }), 'CommandRejected')[0]?.reason).toBe('drawing');
    expect(ofType(step(sim, { type: 'throw', x: 10, y: 1.5 }), 'CommandRejected')[0]?.reason).toBe('not in hand');
    steps(sim, 48);
    expect(ofType(step(sim, { type: 'fire', x: 10, y: 1.5 }), 'ShotFired')).toHaveLength(1);
    step(sim, { type: 'equip', item: 'hands' });
    expect(gun.hand).toBe('hands');
    expect(ofType(step(sim, { type: 'fire', x: 10, y: 1.5 }), 'CommandRejected')[0]?.reason).toBe('not in hand');
  });

  it('spare rounds run out: a reload takes what is left, then the revolver is empty', () => {
    const sim = aboardAt(config({ player: { ...COMBAT_ON.player, spareRounds: 4, shotGapTicks: 0, reloadTicks: 10 } }), 3, 3.5);
    const gun = S(sim).run!.players[1]!.gun!;
    expect(gun.spare).toBe(4);
    for (let i = 0; i < 6; i++) step(sim, { type: 'fire', x: 1, y: 3.5 });
    const ev = steps(sim, 12);
    expect(ofType(ev, 'GunReloaded')[0]).toMatchObject({ rounds: 4, spare: 0 });
    for (let i = 0; i < 4; i++) step(sim, { type: 'fire', x: 1, y: 3.5 });
    expect(gun.rounds).toBe(0);
    expect(gun.reloadTicks).toBe(0);
    expect(ofType(step(sim, { type: 'fire', x: 1, y: 3.5 }), 'CommandRejected')[0]?.reason).toBe('out of ammo');
    expect(ofType(step(sim, { type: 'reload' }), 'CommandRejected')[0]?.reason).toBe('out of ammo');
  });

  it('a guard who sees the revolver in hand goes alert at once', () => {
    const seen = (alertOnDrawnGun: boolean) => {
      const sim = aboardAt(config({ guards: { ...COMBAT_ON.guards, alertOnDrawnGun } }), 10.5, 1.5, 12.5, 1.5);
      Object.assign(S(sim).run!.guards[0]!, { fx: -1, fy: 0 });
      steps(sim, 2);
      return S(sim).run!.guards[0]!.state;
    };
    expect(seen(true)).toBe('alert');
    expect(seen(false)).toBe('suspicious');
  });

  it('shoots through a window and knocks a guard out with two hits', () => {
    const sim = aboardAt(config(), 3, 1.5);
    const g = S(sim).run!.guards[0]!;
    const first = step(sim, { type: 'fire', x: 12.5, y: 1.5 });
    expect(ofType(first, 'ShotFired')[0]).toMatchObject({ player: 1, car: 1, left: 5, roof: false });
    // Heard: the guard goes alert, and the shot adds shotFired heat (2) on top of the alarm.
    expect(g.state).toBe('alert');
    expect(ofType(first, 'HeatChanged').map((e) => e.cause)).toContain('shotFired');
    let ev = steps(sim, 30);
    expect(ofType(ev, 'GuardHit')[0]).toMatchObject({ guard: g.id, hp: 1 });
    expect(ofType(ev, 'ShotEnded')[0]?.why).toBe('hit');
    const gx = g.x, gy = g.y;
    ev = [...step(sim, { type: 'fire', x: gx, y: gy }), ...steps(sim, 30)];
    expect(ofType(ev, 'GuardDowned')).toHaveLength(1);
    expect(g.down).toBe(true);
    expect(ofType(ev, 'HeatChanged').map((e) => e.cause)).toContain('actorKilled');
    expect(S(sim).run!.players[1]!.gun!.hits).toBe(2);
    // Knocked out, it stays where it fell and never catches or shoots.
    const at = { x: g.x, y: g.y };
    ev = steps(sim, 120);
    expect({ x: g.x, y: g.y }).toEqual(at);
    expect(ofType(ev, 'ShotFired').filter((e) => e.guard !== undefined)).toEqual([]);
  });

  it('is stopped by a wall', () => {
    const sim = aboardAt(config(), 3, 3.5, 12.5, 3.5);
    const ev = [...step(sim, { type: 'fire', x: 12.5, y: 3.5 }), ...steps(sim, 30)];
    expect(ofType(ev, 'GuardHit')).toEqual([]);
    const end = ofType(ev, 'ShotEnded').find((e) => e.shot === 0)!;
    expect(end.why).toBe('wall');
    expect(end.x).toBeGreaterThan(7.5);
    expect(end.x).toBeLessThan(8.2);
  });

  it('is taken by cover some of the time', () => {
    const whys: string[] = [];
    for (let k = 0; k < 16; k++) {
      // Shooting along row 4 from x 2 toward the crate at x 5, at a point on the floor past it.
      const sim = aboardAt(config(), 1.5, 4.5, 12.5, 1.5, `cover-${k}`);
      const ev = [...step(sim, { type: 'fire', x: 7, y: 4.5 }), ...steps(sim, 30)];
      whys.push(ofType(ev, 'ShotEnded').find((e) => e.shot === 0)!.why);
    }
    expect(whys).toContain('cover');
    expect(whys.some((w) => w !== 'cover')).toBe(true);
  });

  it('runs out after six shots, reloads on its own, and Y reloads early', () => {
    const cfg = config();
    const sim = aboardAt(cfg, 3, 3.5, 12.5, 3.5);
    for (let k = 0; k < 6; k++) {
      expect(ofType(step(sim, { type: 'fire', x: 6, y: 3.5 }), 'ShotFired')).toHaveLength(1);
      // Too soon: the hammer is still coming back.
      if (k === 0) expect(ofType(step(sim, { type: 'fire', x: 6, y: 3.5 }), 'CommandRejected')[0]?.reason).toBe('cocking');
      steps(sim, cfg.values.combat.player.shotGapTicks);
    }
    const gun = S(sim).run!.players[1]!.gun!;
    expect(gun.rounds).toBe(0);
    expect(ofType(step(sim, { type: 'fire', x: 6, y: 3.5 }), 'CommandRejected')[0]?.reason).toBe('reloading');
    const ev = steps(sim, cfg.values.combat.player.reloadTicks);
    expect(ofType(ev, 'GunReloaded')[0]?.rounds).toBe(6);
    expect(ofType(step(sim, { type: 'reload' }), 'CommandRejected')[0]?.reason).toBe('full');
    step(sim, { type: 'fire', x: 6, y: 3.5 });
    expect(ofType(step(sim, { type: 'reload' }), 'CommandRejected')).toEqual([]);
    expect(gun.reloadTicks).toBeGreaterThan(0);
  });
});

describe('guards who shoot back', () => {
  it('draw once the player fires, or at the top heat band', () => {
    const sim = aboardAt(config(), 3, 1.5);
    expect(guardsMayShoot(S(sim), config())).toBe(false);
    S(sim).run!.heat = 90;
    expect(guardsMayShoot(S(sim), config())).toBe(true);
    expect(guardsMayShoot(S(sim), config({ guards: { ...COMBAT_ON.guards, atHeatBand: null } }))).toBe(false);
    S(sim).run!.heat = 0;
    S(sim).run!.players[1]!.gun!.fired = 1;
    expect(guardsMayShoot(S(sim), config())).toBe(true);
    expect(guardsMayShoot(S(sim), config({ guards: { ...COMBAT_ON.guards, afterPlayerFires: false } }))).toBe(false);
  });

  it('stop, aim for aimSec, fire, and a hit costs day health, spaced by the hit cooldown', () => {
    const cfg = config();
    // The guard faces the player through the window, alert, at high heat.
    const sim = aboardAt(cfg, 3, 1.5, 9.5, 1.5);
    const g = S(sim).run!.guards[0]!;
    Object.assign(g, { fx: -1, fy: 0, state: 'alert' });
    S(sim).run!.heat = 90;
    const p = S(sim).players[0]!;
    const health = p.health;
    const ev = step(sim);
    expect(ofType(ev, 'GuardAiming')).toHaveLength(1);
    const at = { x: g.x, y: g.y };
    const aimed = steps(sim, cfg.values.combat.guards.aimTicks - 1);
    expect(ofType(aimed, 'ShotFired')).toEqual([]);
    // It stood still to aim.
    expect({ x: g.x, y: g.y }).toEqual(at);
    const fired = steps(sim, 20);
    expect(ofType(fired, 'ShotFired')[0]).toMatchObject({ guard: g.id });
    const dmg = ofType(fired, 'DamageDealt')[0]!;
    expect(dmg).toMatchObject({ cause: 'shot', guard: g.id, amount: 15 });
    expect(p.health).toBe(health - 15);
    // A second shot inside the hit cooldown does no damage.
    p.hitCooldownTicks = 30;
    g.gun = { aimTicks: 1, cooldownTicks: 0 };
    const second = steps(sim, 20);
    expect(ofType(second, 'ShotEnded').some((e) => e.why === 'hit')).toBe(true);
    expect(ofType(second, 'DamageDealt')).toEqual([]);
  });

  it('do not shoot while they may not: they chase and throw you off as before', () => {
    const cfg = config();
    const sim = aboardAt(cfg, 3, 1.5, 9.5, 1.5);
    const g = S(sim).run!.guards[0]!;
    Object.assign(g, { fx: -1, fy: 0, state: 'alert' });
    const ev = steps(sim, 120);
    expect(ofType(ev, 'GuardAiming')).toEqual([]);
    expect(ofType(ev, 'ShotFired')).toEqual([]);
  });
});
