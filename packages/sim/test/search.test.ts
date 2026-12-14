// Guards search where they lost you (Devlin, PR #58 playtest): check the last spot, then look out
// the doors and into the gap between cars near it for `ai.search.lookAroundTicks` before calming down.
import { describe, it, expect } from 'vitest';
import {
  carFrame, createSim, guardTuning, isSearching, searchSpots, Space, spaceAt, toTrain, trainGrid,
  type Command, type GameState, type GuardState, type Sim, type SimConfig, type SimEvent,
} from '../src';
import { asciiCar, OUTSIDE, TEST_CARS, TEST_MAIL_TRAIN, testConfig, testMap } from './fixtures';

type Values = SimConfig['values'];

/** A car with a two-cell door on each side (cols 7-8) and end doors (rows 2-3); one guard. */
const CAR = asciiCar('guarded', ['#######DD#######', '#..............#', 'D..............D', 'D..............D', '#..............#', '#######DD#######'], {
  entryPoints: [{ id: 'side-left', side: 'left', cell: [7, 0] }, { id: 'side-right', side: 'right', cell: [7, 5] }, { id: 'front', side: 'front', cell: [0, 2] }, { id: 'rear', side: 'rear', cell: [15, 2] }],
  guardSpawns: [{ cell: [12, 2], facing: 'left' }],
});

/** A car with one crate in the middle of row 2. */
const CRATE_CAR = asciiCar('guarded', ['################', '#..............#', 'D.......C......D', 'D..............D', '#..............#', '################'], {
  entryPoints: [{ id: 'front', side: 'front', cell: [0, 2] }, { id: 'rear', side: 'rear', cell: [15, 2] }],
  guardSpawns: [{ cell: [12, 2], facing: 'left' }],
});

const SEARCH: Values['ai']['search'] = {
  enabled: true, whenSuspicious: true, distractions: true, lookAroundTicks: 300, reachTimeoutTicks: 600, radiusTiles: 8, maxSpots: 3, peekTicks: 45, afterSearch: 'stand', sweepTurnRateCosPerTick: Math.cos(Math.PI / 360), sweepTurnRateSinPerTick: Math.sin(Math.PI / 360), sweepTicks: 150, speedTilesPerTick: 2.5 / 60,
  places: { doors: true, gaps: true, cover: false },
};

function searchConfig(search: Partial<Values['ai']['search']> = {}, ai: Partial<Values['ai']> = {}): SimConfig {
  const base = testConfig();
  return testConfig({}, 'srch0001', {
    outside: OUTSIDE,
    carTemplates: { ...TEST_CARS, 'search-car': CAR, 'crate-car': CRATE_CAR },
    trains: { ...base.values.trains, mail: { ...TEST_MAIL_TRAIN, carType: 'guarded', layouts: ['search-car'], carCount: 2, caboose: undefined, loot: undefined, guards: { base: 1 } } },
    trainMix: { ...base.values.trainMix, mailTrain: 'mail' },
    // Short sight, so the hidden player stays hidden however the guard turns.
    ai: { ...base.values.ai, guardCatch: 'thrown-off', sight: { ...base.values.ai.sight, rangeTiles: 1, ledgeRangeTiles: 1 }, guardMemory: { ...base.values.ai.guardMemory, enabled: true }, search: { ...SEARCH, ...search }, ...ai },
  });
}

const S = (sim: Sim) => sim.state as GameState;
const step = (sim: Sim, ...commands: Command[]) => sim.step([{ player: 1, commands }]).events;
const steps = (sim: Sim, n: number, ...commands: Command[]) => { const ev: SimEvent[] = []; for (let i = 0; i < n; i++) ev.push(...step(sim, ...commands)); return ev; };
const ofType = <T extends SimEvent['type']>(ev: SimEvent[], type: T) => ev.filter((e): e is Extract<SimEvent, { type: T }> => e.type === type);
const guard = (sim: Sim) => S(sim).run!.guards[0]!;

/** Committed and aboard, hidden in the engine (no doors), with the guard in car 1 at (x, y) alert and last knowing you at `known`. */
function lostYou(cfg: SimConfig, known: { x: number; y: number }, at = { x: 12.5, y: 2.5 }, state: GuardState['state'] = 'alert'): Sim {
  const sim = createSim({ config: cfg, map: testMap(() => 'open', { x: 116, y: 22 }), seed: 'search', playerIds: [1] });
  const s = S(sim);
  s.world.trains[0]!.d = 100;
  step(sim, { type: 'startRun', trainId: s.world.trains[0]!.id });
  s.run!.phase = 'aboard';
  s.world.horses[0]!.mode = 'away';
  s.players[0]!.placement = { frame: carFrame(s.world.trains[0]!.id, 0), x: 2.5, y: 2.5, layer: 'interior' };
  s.run!.guards = s.run!.guards.slice(0, 1);
  Object.assign(s.run!.guards[0]!, {
    car: 1, x: at.x, y: at.y, fx: -1, fy: 0, state, spotted: true, remembers: true, rounds: null, patrol: null, talk: null,
    lastKnown: { car: 1, x: known.x, y: known.y, roof: false }, lostTicks: 0, calmTicks: 0, search: null,
  });
  return sim;
}

/** The kinds of space a guard stands on over `n` ticks, with the events. */
function watch(sim: Sim, cfg: SimConfig, n: number) {
  const seen = new Set<number>();
  const ev: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    ev.push(...step(sim));
    const g = guard(sim), grid = trainGrid(cfg, S(sim).world.trains[0]!.cars);
    seen.add(spaceAt(grid, toTrain(grid, g.car, g.x), g.y));
  }
  return { seen, ev };
}

describe('search spots', () => {
  const cfg = searchConfig();
  const grid = trainGrid(cfg, ['engine', 'search-car', 'search-car']);

  it('near the rear of a car: the gap behind it, once; further out the side doors too, looking out', () => {
    const near = searchSpots(grid, cfg, toTrain(grid, 1, 14.5), 2.5);
    expect(near).toHaveLength(1);
    expect(spaceAt(grid, toTrain(grid, near[0]!.car, near[0]!.x), near[0]!.y)).toBe(Space.Platform);
    // The platform by the gap looks across it to the next car (+x, toward the rear), then both ways along the sides.
    expect(near[0]!.looks.map(([x, y]) => [Math.sign(x) + 0, Math.sign(y) + 0])).toEqual([[1, 0], [0, -1], [0, 1]]);
    const wide = searchSpots(grid, searchConfig({ radiusTiles: 12 }), toTrain(grid, 1, 14.5), 2.5);
    expect(wide).toHaveLength(3);
    expect(wide[0]).toEqual(near[0]);
    const sides = wide.slice(1);
    expect(sides.map((sp) => spaceAt(grid, toTrain(grid, sp.car, sp.x), sp.y))).toEqual([Space.Ledge, Space.Ledge]);
    // Each looks out of its door, away from the car.
    for (const sp of sides) expect(Math.sign(sp.looks[0]![1])).toBe(sp.y < 0 ? -1 : 1);
  });

  it('beside low cover it looks past the crate at both sides of it', () => {
    const cfg = searchConfig({ places: { doors: false, gaps: false, cover: true } });
    const cg = trainGrid(cfg, ['engine', 'crate-car']);
    // Coming from the front of the car along row 2: the first spot is beside the crate.
    const spots = searchSpots(cg, cfg, toTrain(cg, 1, 5.5), 2.5);
    expect(spots.length).toBeGreaterThan(0);
    const sp = spots[0]!;
    const crate = { x: 8.5, y: 2.5 };
    // Each look points at a cell next to the crate (the one in front of it and the one behind it, or above and below).
    expect(sp.looks.length).toBe(2);
    for (const [lx, ly] of sp.looks) {
      const tx = sp.x + lx, ty = sp.y + ly;
      expect(Math.abs(tx - crate.x) + Math.abs(ty - crate.y)).toBeCloseTo(1);
    }
    expect(sp.looks[0]).not.toEqual(sp.looks[1]);
  });

  it('follows ai.search.places and maxSpots', () => {
    const at = [toTrain(grid, 1, 14.5), 2.5] as const;
    expect(searchSpots(grid, searchConfig({ places: { doors: false, gaps: false, cover: false } }), ...at)).toEqual([]);
    expect(searchSpots(grid, searchConfig({ maxSpots: 1 }), ...at)).toHaveLength(1);
    // Doors only: every spot is a doorway step looking out of the car, then both ways along the platform or ledge.
    const doors = searchSpots(grid, searchConfig({ places: { doors: true, gaps: false, cover: false } }), ...at);
    expect(doors.length).toBeGreaterThan(0);
    for (const sp of doors) {
      expect(sp.looks).toHaveLength(3);
      const [[ox, oy], a, b] = sp.looks as [[number, number], [number, number], [number, number]];
      expect(a[0] * ox + a[1] * oy).toBeCloseTo(0);
      expect(b).toEqual([-a[0], -a[1]]);
    }
    // Out of reach: nothing within 0 steps but its own cell, which is inside.
    expect(searchSpots(grid, searchConfig({ radiusTiles: 0 }), ...at)).toEqual([]);
  });
});

describe('a guard that lost you', () => {
  it('walks to the last spot, then steps outside to look, and only calms down after the look-around', () => {
    const cfg = searchConfig();
    const ai = cfg.values.ai;
    const sim = lostYou(cfg, { x: 14.5, y: 2.5 }, { x: 4.5, y: 2.5 });
    // Chase, then search: it gets to the spot even though that takes longer than alertCalmTicks would allow.
    const { seen, ev } = watch(sim, cfg, ai.loseSightTicks + 600);
    expect(seen.has(Space.Platform)).toBe(true);
    const calm = ofType(ev, 'GuardStateChanged').filter((e) => e.from === 'alert');
    expect(calm).toHaveLength(1);
    // 10 tiles at 2.5 tiles/s after the 3 s chase gave up, then the 5 s look-around: well past alertCalmTicks (6 s).
    expect(calm[0]!.tick).toBeGreaterThan(ai.loseSightTicks + ai.search.lookAroundTicks);
  });

  it('with ai.search off, it sweeps at the spot and never steps outside', () => {
    const cfg = searchConfig({ enabled: false });
    const sim = lostYou(cfg, { x: 10.5, y: 2.5 });
    // Until it calms right down (alertCalm 6 s, then calm 4 s), when it heads back to its post.
    const { seen, ev } = watch(sim, cfg, 590);
    expect([...seen]).toEqual([Space.Inside]);
    expect(ofType(ev, 'GuardStateChanged').map((e) => e.to)).toContain('suspicious');
    expect(guard(sim).search ?? null).toBeNull();
  });

  it('looks around longer at higher heat: heatGuards.searchBonusTicks adds to the look-around', () => {
    const base = searchConfig();
    const cfg = searchConfig({}, { heatGuards: { ...base.values.ai.heatGuards, enabled: true } });
    expect(guardTuning(cfg, 0).lookAroundTicks).toBe(300);
    expect(guardTuning(cfg, 1e6).lookAroundTicks).toBe(300 + cfg.values.ai.heatGuards.searchBonusTicks[2]!);
  });

  it('holds alert for the whole look-around', () => {
    const cfg = searchConfig({ lookAroundTicks: 600 });
    const sim = lostYou(cfg, { x: 12.5, y: 2.5 });
    // Already at the spot: loseSight (180) + 600 look-around, past alertCalmTicks (360).
    steps(sim, cfg.values.ai.loseSightTicks + 500);
    expect(guard(sim).state).toBe('alert');
    expect(isSearching(guard(sim), cfg)).toBe(true);
    steps(sim, 200);
    expect(guard(sim).state).toBe('suspicious');
  });

  it('once the look-around is over it stands still facing one way while it calms down (afterSearch stand), or keeps sweeping', () => {
    const facings = (afterSearch: 'stand' | 'sweep') => {
      const cfg = searchConfig({ lookAroundTicks: 60, afterSearch });
      const sim = lostYou(cfg, { x: 12.5, y: 2.5 });
      steps(sim, cfg.values.ai.loseSightTicks + 300);
      expect(guard(sim).state).toBe('suspicious');
      const seen = new Set<string>();
      for (let i = 0; i < 120; i++) { step(sim); seen.add(`${guard(sim).fx.toFixed(3)},${guard(sim).fy.toFixed(3)}`); }
      return seen.size;
    };
    expect(facings('stand')).toBe(1);
    expect(facings('sweep')).toBeGreaterThan(1);
  });

  it('gives up reaching an unreachable spot after reachTimeoutTicks and looks round where it is', () => {
    const cfg = searchConfig({ reachTimeoutTicks: 30 });
    // Inside a wall: never reached.
    const sim = lostYou(cfg, { x: 0.2, y: 0.2 });
    steps(sim, cfg.values.ai.loseSightTicks + 40);
    expect(guard(sim).search?.phase).toBe('look');
  });

  it('a suspicious guard that remembers you searches too (whenSuspicious); one that does not just looks', () => {
    const on = lostYou(searchConfig(), { x: 14.5, y: 2.5 }, { x: 12.5, y: 2.5 }, 'suspicious');
    steps(on, 120);
    expect(guard(on).search).toBeTruthy();
    const off = lostYou(searchConfig({ whenSuspicious: false }), { x: 14.5, y: 2.5 }, { x: 12.5, y: 2.5 }, 'suspicious');
    steps(off, 120);
    expect(guard(off).search ?? null).toBeNull();
    const forgets = lostYou(searchConfig(), { x: 14.5, y: 2.5 }, { x: 12.5, y: 2.5 }, 'suspicious');
    delete guard(forgets).remembers;
    steps(forgets, 120);
    expect(guard(forgets).search ?? null).toBeNull();
  });

  it('a guard that hears a distraction rock searches round where it landed (distractions), or only walks over to look', () => {
    const thrown = (distractions: boolean) => {
      const cfg = searchConfig({ distractions });
      const sim = lostYou(cfg, { x: 14.5, y: 2.5 }, { x: 12.5, y: 2.5 }, 'unaware');
      delete guard(sim).remembers;
      Object.assign(guard(sim), { spotted: false, lastKnown: null });
      // Stand in car 1's front, far from the guard, and throw toward the rear door.
      S(sim).players[0]!.placement = { ...S(sim).players[0]!.placement, frame: carFrame(S(sim).world.trains[0]!.id, 1), x: 2.5, y: 2.5 };
      const ev = step(sim, { type: 'throw', x: 9.5, y: 3.5 });
      expect(ofType(ev, 'DistractionThrown')[0]?.heard).toBe(1);
      return { sim, cfg };
    };
    const on = thrown(true);
    expect(guard(on.sim).state).toBe('suspicious');
    expect(guard(on.sim).search?.phase).toBe('reach');
    steps(on.sim, 60);
    expect(guard(on.sim).search?.done).toBe(false);
    const off = thrown(false);
    steps(off.sim, 60);
    expect(guard(off.sim).search ?? null).toBeNull();
  });

  it('seeing you again ends the search and resumes the chase', () => {
    const cfg = searchConfig();
    const sim = lostYou(cfg, { x: 12.5, y: 2.5 });
    steps(sim, cfg.values.ai.loseSightTicks + 30);
    expect(guard(sim).search).toBeTruthy();
    const g = guard(sim);
    S(sim).players[0]!.placement = { ...S(sim).players[0]!.placement, frame: carFrame(S(sim).world.trains[0]!.id, 1), x: g.x + g.fx * 0.8, y: g.y + g.fy * 0.8 };
    const ev = step(sim);
    // It saw you, so the search is over and it chases again: here it is close enough to throw you off at once.
    expect(ofType(ev, 'ThrownOff').length === 1 || (guard(sim).search == null && guard(sim).lostTicks === 0)).toBe(true);
  });
});
