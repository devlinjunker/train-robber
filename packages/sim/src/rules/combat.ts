// The combat test (a spike pulled forward from Phase 3, preset combat-test; plan:
// https://claude.ai/artifact/DhjLUMZxAVzdAFBh1R1sx5). The player's revolver aboard, and guards who
// shoot back once `guardsMayShoot` says so. Shots fly in train coordinates like guards walk, so they
// move with the train; walls stop them, windows let them through, cover cells take their `cover`
// share. Everything random uses the `combat` stream, so replays stay in sync.
import { nextU32 } from '../rng';
import type { GameState, GuardState, GunRejection, GunState, HandItem, PlayerId, PlayerState, ShotState, SimConfig, SimEvent } from '../types';
import { parseCarFrame } from '../world/frames';
import { fromTrain, gridCell, guardSees, hearShot, Space, toTrain, trainGrid, tuningFor, type SightTarget, type TrainGrid } from '../world/guards';
import { heatBandIndex, raiseHeatFor } from './heat';

/** What combat needs from the tick; `RunCtx` satisfies it. */
export interface CombatCtx {
  state: GameState;
  config: SimConfig;
  emit(ev: SimEvent): void;
}

/** Sub-step of a shot's flight, in tiles: well under a hit radius, so a shot never skips a guard or a wall. */
const SHOT_STEP = 0.1;
/** A shot flies over cover this close to whoever fired it. */
const COVER_CLEAR_TILES = 1;
/** Move axes past this share of full are running, as in guards.ts (the client walks at half and runs at full). */
const RUN_AXIS = 0.75;

const unit = (state: GameState) => nextU32(state.rng, 'combat') / 4294967296;

/** A full revolver at the start of a run, or null with combat off (so the default game's state is unchanged). */
export function freshGun(config: SimConfig): GunState | null {
  const c = config.values.combat;
  if (!c.enabled) return null;
  const p = c.player;
  return {
    hand: p.startHand, drawTicks: p.startHand === 'revolver' ? p.drawTicks : 0,
    rounds: p.rounds, ...(p.spareRounds === null ? {} : { spare: p.spareRounds }), gapTicks: 0, reloadTicks: 0, fired: 0, hits: 0,
  };
}

/** Whether the revolver is in hand (picked on the item wheel; drawn or still drawing). */
export function gunInHand(gun: GunState | undefined): boolean {
  return gun?.hand === 'revolver';
}

/**
 * The item wheel (T aboard), `equip`: put `item` in hand. The revolver takes `combat.player.drawSec`
 * to draw; rocks and empty hands are instant. Refused with combat off or off the train.
 */
export function equipItem(ctx: CombatCtx, p: PlayerState, item: HandItem, reject: (why: 'disabled' | 'not aboard' | 'busy') => void): void {
  const { state, config } = ctx;
  const c = config.values.combat;
  if (!c.enabled) return reject('disabled');
  const rp = state.run?.players[p.id];
  if (!rp) return reject('not aboard');
  if (item !== 'rock' && item !== 'hands' && item !== 'revolver') return reject('busy');
  const gun = (rp.gun ??= freshGun(config)!);
  if (gun.hand === item) return;
  gun.hand = item;
  gun.drawTicks = item === 'revolver' ? c.player.drawTicks : 0;
  ctx.emit({ type: 'ItemEquipped', tick: state.tick, player: p.id, item });
}

/**
 * Whether the run's guards draw (plan question C1): with combat on, once heat reaches
 * `combat.guards.atHeatBand`, or once the player has fired this robbery with
 * `combat.guards.afterPlayerFires`. The bounty PR can swap this to read bounty tiers instead.
 */
export function guardsMayShoot(state: Readonly<GameState>, config: SimConfig): boolean {
  const c = config.values.combat;
  const run = state.run;
  if (!c.enabled || !run) return false;
  if (c.guards.atHeatBand !== null && heatBandIndex(run.heat, config.values.heat) >= c.guards.atHeatBand) return true;
  return c.guards.afterPlayerFires && Object.values(run.players).some((rp) => (rp.gun?.fired ?? 0) > 0);
}

/** Whether a grid cell stops a shot: anything that blocks sight (walls, shut doors); windows and doorways let it through. */
function stopsShot(g: TrainGrid, cell: number): boolean {
  return g.blocksSight[cell] === 1;
}

/**
 * Turn unit (dx, dy) by about `deg` degrees (at most 45 either way). No trig in the sim (it differs
 * across engines): the turn's tangent comes from its series, then the result is normalised.
 */
function rotate(dx: number, dy: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180, a2 = a * a;
  const t = a * (1 + a2 * (1 / 3 + a2 * (2 / 15 + a2 * (17 / 315))));
  const x = dx - dy * t, y = dy + dx * t, n = Math.sqrt(x * x + y * y);
  return [x / n, y / n];
}

/** Where the player stands on the run's train for combat: train point, layer, car and its frame. */
function playerOnTrain(state: GameState, config: SimConfig, p: PlayerState): (SightTarget & { grid: TrainGrid }) | null {
  const run = state.run;
  const rp = run?.players[p.id];
  const f = parseCarFrame(p.placement.frame);
  if (!run || !rp || !f || f.trainId !== run.trainId || (run.phase !== 'aboard' && run.phase !== 'extracting')) return null;
  const train = state.world.trains.find((t) => t.id === run.trainId);
  if (!train) return null;
  const grid = trainGrid(config, train.cars);
  return { grid, lx: toTrain(grid, f.car, p.placement.x), y: p.placement.y, roof: p.placement.layer === 'roof', car: f.car, x: p.placement.x, crouched: rp.crouched };
}

/** Put a shot in flight and say so. */
function launch(ctx: CombatCtx, grid: TrainGrid, from: { player?: PlayerId; guard?: number }, at: { lx: number; y: number; roof: boolean; car: number; x: number }, dx: number, dy: number, left?: number): void {
  const run = ctx.state.run!;
  const id = run.nextShotId ?? 0;
  run.nextShotId = id + 1;
  const shot: ShotState = { id, ...from, lx: at.lx, y: at.y, dx, dy, left: ctx.config.values.combat.shot.rangeTiles, roof: at.roof, cell: gridCell(grid, at.lx, at.y) };
  (run.shots ??= []).push(shot);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  ctx.emit({ type: 'ShotFired', tick: ctx.state.tick, shot: id, ...from, car: at.car, x: r(at.x), y: r(at.y), dx: r(dx), dy: r(dy), roof: at.roof, ...(left === undefined ? {} : { left }) });
}

/**
 * A click aboard with the revolver in hand, `fire`: shoot at car-frame point (x, y) of the player's car.
 * Refused with combat off, off the train, mid-climb or jump, with something else in hand or still
 * drawing, while reloading or between shots, out of ammo, or at your feet.
 * Every guard within `combat.shot.hearTiles` hears it and goes alert, and it adds `shotFired` heat.
 */
export function fireGun(ctx: CombatCtx, p: PlayerState, x: number, y: number, reject: (why: GunRejection | 'disabled' | 'not aboard' | 'busy' | 'standing still') => void): void {
  const { state, config } = ctx;
  const c = config.values.combat;
  if (!c.enabled) return reject('disabled');
  const at = playerOnTrain(state, config, p);
  const rp = state.run?.players[p.id];
  if (!at || !rp) return reject('not aboard');
  if (rp.climb || rp.air) return reject('busy');
  const gun = (rp.gun ??= freshGun(config)!);
  if (gun.hand !== 'revolver') return reject('not in hand');
  if (gun.drawTicks > 0) return reject('drawing');
  if (gun.rounds <= 0 && gun.reloadTicks <= 0 && gun.spare === 0) return reject('out of ammo');
  if (gun.reloadTicks > 0 || gun.rounds <= 0) return reject('reloading');
  if (gun.gapTicks > 0) return reject('cocking');
  const tx = Number(x) - p.placement.x, ty = Number(y) - p.placement.y, d = Math.sqrt(tx * tx + ty * ty);
  if (!Number.isFinite(d) || d < 1e-6) return reject('standing still');
  const running = Math.sqrt(p.move.x * p.move.x + p.move.y * p.move.y) / 127 > RUN_AXIS && !rp.crouched;
  const spread = running ? c.player.runSpreadDeg : c.player.spreadDeg;
  const [dx, dy] = rotate(tx / d, ty / d, (unit(state) - 0.5) * spread);
  gun.rounds -= 1;
  gun.fired += 1;
  gun.gapTicks = c.player.shotGapTicks;
  if (gun.rounds <= 0) startReload(ctx, p, gun);
  launch(ctx, at.grid, { player: p.id }, at, dx, dy, gun.rounds);
  raiseHeatFor(ctx, 'shotFired');
  hearShot(ctx, at.grid, at.lx, at.y, c.shot.hearTiles, { car: at.car, x: at.x, y: at.y, roof: at.roof }, c.shot.restOfTrain);
}

/** Y aboard, `reload`: start reloading early. Refused with combat off, off the train, already reloading or full. */
export function reloadGun(ctx: CombatCtx, p: PlayerState, reject: (why: GunRejection | 'disabled' | 'not aboard') => void): void {
  const { state, config } = ctx;
  if (!config.values.combat.enabled) return reject('disabled');
  const rp = state.run?.players[p.id];
  if (!rp || !playerOnTrain(state, config, p)) return reject('not aboard');
  const gun = (rp.gun ??= freshGun(config)!);
  if (gun.reloadTicks > 0) return reject('reloading');
  if (gun.rounds >= config.values.combat.player.rounds) return reject('full');
  if (gun.spare === 0) return reject('out of ammo');
  startReload(ctx, p, gun);
}

/** Start a reload (none with no spare rounds left); at once with `reloadSec` 0. */
function startReload(ctx: CombatCtx, p: PlayerState, gun: GunState): void {
  if (gun.spare === 0) return;
  gun.reloadTicks = ctx.config.values.combat.player.reloadTicks;
  if (gun.reloadTicks <= 0) finishReload(ctx, p, gun);
}

/** Fill the cylinder from the spare rounds (all of it with unlimited spares). */
function finishReload(ctx: CombatCtx, p: PlayerState, gun: GunState): void {
  const need = ctx.config.values.combat.player.rounds - gun.rounds;
  const take = gun.spare === undefined ? need : Math.min(need, gun.spare);
  gun.rounds += take;
  if (gun.spare !== undefined) gun.spare -= take;
  ctx.emit({ type: 'GunReloaded', tick: ctx.state.tick, player: p.id, rounds: gun.rounds, ...(gun.spare === undefined ? {} : { spare: gun.spare }) });
}

/**
 * Tick system 7b, after the guards: the player's revolver (cocking and reloading), guards who may
 * shoot aiming and firing, then every shot in flight. A guard who is aiming stands still (the guard
 * system skips its move while `gun.aimTicks` is above 0).
 */
export function combatSystem(ctx: CombatCtx): void {
  const { state, config } = ctx;
  const c = config.values.combat;
  const run = state.run;
  if (!c.enabled || !run) return;
  for (const p of state.players) {
    const gun = run.players[p.id]?.gun;
    if (!gun) continue;
    if (gun.gapTicks > 0) gun.gapTicks -= 1;
    if (gun.drawTicks > 0) gun.drawTicks -= 1;
    if (gun.reloadTicks > 0 && --gun.reloadTicks === 0) finishReload(ctx, p, gun);
  }
  guardGuns(ctx);
  moveShots(ctx);
}

/** Guards who may shoot: an alert guard who sees the player within range stops, aims for `aimSec`, fires, then chases for `cooldownSec`. */
function guardGuns(ctx: CombatCtx): void {
  const { state, config } = ctx;
  const run = state.run!;
  const c = config.values.combat.guards;
  const may = guardsMayShoot(state, config);
  const p = state.players.find((q) => run.players[q.id]);
  const target = p ? playerOnTrain(state, config, p) : null;
  const rp = p ? run.players[p.id] : undefined;
  for (const g of run.guards) {
    if (g.down) continue;
    const gun = (g.gun ??= { aimTicks: 0, cooldownTicks: 0 });
    if (gun.cooldownTicks > 0) gun.cooldownTicks -= 1;
    const sees = !!target && !!rp && !rp.air && canShootAt(config, target.grid, g, target, c.rangeTiles, run);
    if (gun.aimTicks > 0) {
      // Lost sight of you, or no longer allowed: it lowers the gun.
      if (!may || !sees || !target) { gun.aimTicks = 0; continue; }
      faceToward(g, target.grid, target);
      if (--gun.aimTicks > 0) continue;
      fireAt(ctx, target.grid, g, target);
      gun.cooldownTicks = c.cooldownTicks;
    } else if (may && sees && target && p && gun.cooldownTicks === 0 && g.state === 'alert' && !g.talk) {
      faceToward(g, target.grid, target);
      ctx.emit({ type: 'GuardAiming', tick: state.tick, guard: g.id, player: p.id });
      gun.aimTicks = c.aimTicks;
      if (gun.aimTicks <= 0) { fireAt(ctx, target.grid, g, target); gun.cooldownTicks = c.cooldownTicks; }
    }
  }
}

/** A guard can shoot at the player: steady on its feet, on the same layer, in range and in sight. */
function canShootAt(config: SimConfig, grid: TrainGrid, g: GuardState, t: SightTarget, range: number, run: NonNullable<GameState['run']>): boolean {
  if (g.climb || g.jump || g.slip || g.roof !== t.roof) return false;
  const gx = toTrain(grid, g.car, g.x), dx = t.lx - gx, dy = t.y - g.y;
  if (dx * dx + dy * dy > range * range) return false;
  return guardSees(grid, config, gx, g.y, g.roof, g.fx, g.fy, t, tuningFor(config, run, g).sightBonusTiles);
}

function faceToward(g: GuardState, grid: TrainGrid, t: SightTarget): void {
  const dx = t.lx - toTrain(grid, g.car, g.x), dy = t.y - g.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d > 1e-9) { g.fx = dx / d; g.fy = dy / d; }
}

function fireAt(ctx: CombatCtx, grid: TrainGrid, g: GuardState, t: SightTarget): void {
  const gx = toTrain(grid, g.car, g.x), dx = t.lx - gx, dy = t.y - g.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-9) return;
  const [ux, uy] = rotate(dx / d, dy / d, (unit(ctx.state) - 0.5) * ctx.config.values.combat.guards.spreadDeg);
  launch(ctx, grid, { guard: g.id }, { lx: gx, y: g.y, roof: g.roof, car: g.car, x: g.x }, ux, uy);
}

/** Fly every shot one tick: it stops at a wall, in cover that takes it, on someone it hits, or at the end of its range. */
function moveShots(ctx: CombatCtx): void {
  const { state, config } = ctx;
  const run = state.run!;
  if (!run.shots || run.shots.length === 0) return;
  const train = state.world.trains.find((t) => t.id === run.trainId);
  if (!train) { run.shots = []; return; }
  const grid = trainGrid(config, train.cars);
  const c = config.values.combat;
  const r2 = c.shot.hitRadiusTiles * c.shot.hitRadiusTiles;
  const p = state.players.find((q) => run.players[q.id]);
  const target = p ? playerOnTrain(state, config, p) : null;
  const flying: ShotState[] = [];
  for (const s of run.shots) {
    let travel = c.shot.speedTilesPerTick;
    let why: 'hit' | 'wall' | 'cover' | 'range' | null = null;
    while (travel > 1e-9 && !why) {
      const step = Math.min(SHOT_STEP, travel, s.left);
      s.lx += s.dx * step; s.y += s.dy * step;
      s.left -= step; travel -= step;
      if (!s.roof) {
        const cell = gridCell(grid, s.lx, s.y);
        if (cell < 0 || (grid.space[cell] === Space.None && stopsShot(grid, cell))) { why = 'range'; break; }
        if (cell !== s.cell) {
          s.cell = cell;
          if (stopsShot(grid, cell)) { why = 'wall'; break; }
          // Cover near the shooter is what they shoot over (the crate they crouch behind), so it only takes shots further out.
          const cover = grid.cover[cell]!;
          if (cover > 0 && c.shot.rangeTiles - s.left > COVER_CLEAR_TILES && unit(state) < cover) { why = 'cover'; break; }
        }
      }
      if (s.player !== undefined) {
        const hit = run.guards.find((g) => !g.down && g.roof === s.roof && !g.climb && (toTrain(grid, g.car, g.x) - s.lx) ** 2 + (g.y - s.y) ** 2 <= r2);
        if (hit) { hitGuard(ctx, s.player, hit); why = 'hit'; break; }
      } else if (target && p && target.roof === s.roof && !run.players[p.id]!.climb && (target.lx - s.lx) ** 2 + (target.y - s.y) ** 2 <= r2) {
        hitPlayer(ctx, p, s.guard!);
        why = 'hit';
        break;
      }
      if (s.left <= 1e-9) why = 'range';
    }
    if (why) {
      const at = fromTrain(grid, s.lx);
      ctx.emit({ type: 'ShotEnded', tick: state.tick, shot: s.id, car: at.car, x: Math.round(at.x * 1000) / 1000, y: Math.round(s.y * 1000) / 1000, why });
    } else flying.push(s);
  }
  run.shots = flying;
}

/** A player's shot hits guard `g`: a hit point off, and at none it is knocked out for the robbery (`actorKilled` heat). */
function hitGuard(ctx: CombatCtx, player: PlayerId, g: GuardState): void {
  const { state, config } = ctx;
  const rp = state.run!.players[player];
  if (rp?.gun) rp.gun.hits += 1;
  g.hp = (g.hp ?? config.values.combat.guards.hitPoints) - 1;
  ctx.emit({ type: 'GuardHit', tick: state.tick, player, guard: g.id, car: g.car, hp: Math.max(0, g.hp) });
  if (g.hp > 0) return;
  g.down = true;
  g.gun = { aimTicks: 0, cooldownTicks: 0 };
  g.talk = null;
  g.search = null;
  g.climb = null;
  ctx.emit({ type: 'GuardDowned', tick: state.tick, player, guard: g.id, car: g.car });
  raiseHeatFor(ctx, 'actorKilled');
}

/**
 * A guard's shot hits the player: `combat.guards.damage` off the day's health, spaced by the hit
 * cooldown collisions use (`collision.cooldownSec`), so two shots in one moment cannot stack. Dying
 * goes through the run end as any death does. A hit drops no loot.
 */
function hitPlayer(ctx: CombatCtx, p: PlayerState, guard: number): void {
  const { state, config } = ctx;
  const amount = Math.min(p.health, config.values.combat.guards.damage);
  if (p.hitCooldownTicks > 0 || amount <= 0) return;
  p.health = Math.max(0, p.health - amount);
  p.hitCooldownTicks = config.values.collision.cooldownTicks;
  p.lastHitDamage = amount;
  ctx.emit({ type: 'DamageDealt', tick: state.tick, target: p.id, amount, health: p.health, cause: 'shot', guard });
}
