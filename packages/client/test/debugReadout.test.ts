import { describe, expect, it } from 'vitest';
import { createSim, type GameState, type GuardState } from '@train-robber/sim';
import { actorsLine, debugText, guardsLine, rendererDebugLines } from '../src/present/debug';
import { testConfig, testMap } from './fixtures';

const ai = { guardCatch: 'thrown-off', alertAfterTicks: 30 };

describe('debug readout', () => {
  it('counts the sim actors', () => {
    const sim = createSim({ config: testConfig(), map: testMap(), seed: 'debug', playerIds: [1] });
    const s = sim.state;
    const cars = s.world.trains.reduce((n, t) => n + t.cars.length, 0);
    const total = s.world.trains.length + s.world.horses.length + s.players.length;
    expect(actorsLine(s)).toBe(`actors ${total}: trains ${s.world.trains.length} (${cars} cars)  horses ${s.world.horses.length}  players 1  guards 0`);
  });

  it('lists guards with how close a suspicious one is to alerting', () => {
    const sim = createSim({ config: testConfig(), map: testMap(), seed: 'debug', playerIds: [1] });
    expect(guardsLine(sim.state, ai)).toBe('');
    const guards = [
      { id: 'g1', car: 0, state: 'unaware', sightTicks: 0 },
      { id: 'g2', car: 2, state: 'suspicious', sightTicks: 12 },
    ] as unknown as GuardState[];
    const s = { ...sim.state, run: { guards } } as unknown as GameState;
    expect(guardsLine(s, ai)).toBe('guards (thrown-off): g1 car 0 unaware, g2 car 2 suspicious 12/30');
    expect(actorsLine(s)).toContain('guards 2');
  });

  it('formats renderer stats the way the panel showed them', () => {
    const base = { fps: 59.6, frames: 'frames: usual 16.7 ms', graphics: 'auto', groundResolution: 0.75, scaleFromUrl: false, capFps: 0 };
    expect(rendererDebugLines(base)).toEqual(['frames: usual 16.7 ms', 'fps 60  graphics auto (G)  ground resolution 0.75']);
    expect(rendererDebugLines({ ...base, groundResolution: 1, scaleFromUrl: true, capFps: 30 })[1]).toBe('fps 60  graphics auto (G)  ground resolution 1 (?renderScale)  cap 30 (J)');
  });

  it('shows game lines, then view, then renderer, then recent events, dropping empty ones', () => {
    expect(debugText({ game: ['tick 1', ''], view: ['view iso'], renderer: ['fps 60'] })).toBe('tick 1\nview iso\nfps 60');
    expect(debugText({ game: ['tick 1'], view: [], renderer: ['fps 60'], events: ['e1', 'e2'] })).toBe('tick 1\nfps 60\nrecent events:\ne1\ne2');
  });
});
