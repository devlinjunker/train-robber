// The debug readout (`), split by who knows each fact (renderer decoupling step 7, see
// docs/architecture/renderer-decoupling-audit.md):
// - game: read from the sim, the config and the map; any renderer would show the same lines;
// - view: the client's view state (view mode, zoom, overlays, cones, audio);
// - renderer: what only the drawing knows (fps, frame times, graphics level, ground resolution,
//   frame cap). Step 4 moves these behind `Renderer.debugLines()`.
// Renderer-free and DOM-free: depcruise rule `present-is-renderer-free`.
import type { GameState } from '@train-robber/sim';

export interface DebugReadout {
  game: readonly string[];
  view: readonly string[];
  renderer: readonly string[];
  /** The host's last few sim events, shown last since they are the longest lines. */
  events?: readonly string[];
}

/** The readout as the HUD shows it: game lines, then view, then renderer, then recent events; empty lines dropped. */
export function debugText(r: DebugReadout): string {
  return [...r.game, ...r.view, ...r.renderer, ...(r.events?.length ? ['recent events:', ...r.events] : [])].filter(Boolean).join('\n');
}

/** Everything that moves in the sim, counted: trains (and their cars), horses, players, guards. */
export function actorsLine(s: Readonly<GameState>): string {
  const trains = s.world.trains.length;
  const cars = s.world.trains.reduce((n, t) => n + t.cars.length, 0);
  const horses = s.world.horses.length;
  const players = s.players.length;
  const guards = s.run?.guards.length ?? 0;
  return `actors ${trains + horses + players + guards}: trains ${trains} (${cars} cars)  horses ${horses}  players ${players}  guards ${guards}`;
}

/** The run's guards: id, car and awareness, with how close a suspicious one is to alerting. */
export function guardsLine(s: Readonly<GameState>, ai: { guardCatch: string; alertAfterTicks: number }): string {
  const guards = s.run?.guards ?? [];
  if (!guards.length) return '';
  return `guards (${ai.guardCatch}): ${guards.map((g) => `${g.id} car ${g.car} ${g.state}${g.state === 'suspicious' ? ` ${g.sightTicks}/${ai.alertAfterTicks}` : ''}`).join(', ')}`;
}

/** What only the renderer knows, for its debug lines. */
export interface RendererDebugStats {
  fps: number;
  /** FrameTimes.text() for the last few seconds. */
  frames: string;
  graphics: string;
  groundResolution: number;
  /** The ground resolution comes from `?renderScale=` rather than the graphics level. */
  scaleFromUrl: boolean;
  /** The frame cap when zoomed out, 0 for none. */
  capFps: number;
}

export class FrameTimes {
  private readonly ms: number[] = [];
  private at = 0;
  constructor(private readonly keep = 300) {}
  add(ms: number): void {
    if (this.ms.length < this.keep) this.ms.push(ms); else this.ms[this.at] = ms;
    this.at = (this.at + 1) % this.keep;
  }
  stats(longMs = 33): { median: number; worst: number; long: number; frames: number } {
    const sorted = [...this.ms].sort((a, b) => a - b);
    return { median: sorted[sorted.length >> 1] ?? 0, worst: sorted[sorted.length - 1] ?? 0, long: sorted.filter((v) => v > longMs).length, frames: sorted.length };
  }
  text(longMs = 33): string {
    const s = this.stats(longMs);
    return `frames: usual ${s.median.toFixed(1)} ms  worst ${s.worst.toFixed(0)}  over ${longMs} ms: ${s.long}/${s.frames}`;
  }
}

export function rendererDebugLines(r: RendererDebugStats): string[] {
  return [
    r.frames,
    `fps ${r.fps.toFixed(0)}  graphics ${r.graphics} (G)  ground resolution ${r.groundResolution.toFixed(3).replace(/\.?0+$/, '')}${r.scaleFromUrl ? ' (?renderScale)' : ''}${r.capFps ? `  cap ${r.capFps} (J)` : ''}`,
  ];
}
