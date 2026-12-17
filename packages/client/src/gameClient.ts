// The game client: draws the sim (isometric by default, top-down with V), maps the keyboard into
// commands, and keeps the HUD. It reads sim state and events and never decides an outcome.
import { platformLawmen } from './platformLaw';
import { Application, Container, Text } from 'pixi.js';
import {
  boardingCheck, boardingResistanceActive, doorsClosed, carCatalog, carToWorld, guardTuning, carriedValue, carriedWeight, carryRefusal, carriedSpeedScale, commitTarget, switchTarget, distanceToTrain, nearingTown, nearestLoot, trainInTownLimits, lawTownOf, burstNoiseTiles, searchTicksForLoot,
  HORSE_RADIUS, carBoardingTargets, trainSideLadders, guardsInCone, guardsNearOpenings, sideDoorOpenings, sideOf, sideLadderInReach, targetZoneWidths, aimLanding, fromTrain, hatchInReach, hatchSpot, rocksLeft, worldToCar, ladderInReach, trainLadders, trainSpeedNow, meterPosition, meterZones, mountCheck, noiseRadius, isSearching, lineOfSight, parseCarFrame, playerSpace, runPhase, spaceAt, Space, terrainAt, Terrain, toTrain, trainGrid,
  isPractice, runWantedLevel, lawmenWaitingFor, campCheck, campView, dayClock, dayClockOn,
  type CarOpening, type CarPose, type Command, type Sim, type SimEvent, type TrainState,
  lineTime,
} from '@train-robber/sim';
import type { MapDef, ResolvedConfig, SceneryDef } from '@train-robber/config';
import { InputMapper, KeyboardSource, worldDirToCar, type MapContext, type ViewAction } from './input';
import { Interpolator } from './interp';
import { follow, FOLLOW_RATE, lookAheadTarget } from './camera';
import { clampRunZoom, clampZoom, DEFAULT_ZOOM, depthOf, isoX, isoY, keyDirToWorld, RUN_ZOOM_RANGE, screenToWorld, stepRunZoom, stepZoom, worldToScreen, type Camera } from './projection';
import { createWorldScene } from './iso/worldScene';
import { AutoResolution, FRAME_CAP_FPS, frameCap, GRAPHICS_LABELS, GRAPHICS_PRESETS, graphicsLevel, nextGraphicsLevel, saveFrameCap, saveGraphicsLevel, urlRenderScale } from './graphics';
import { LowResPass } from './lowResPass';
import { nearestOnCar } from './iso/occlusion';
import { createScreenOverlay, type DistanceCue, type MeterView, type TownPointer, type TrainPointer } from './screenOverlay';
import { createHud, type NoticeKind } from './hud';
import { timelapseView } from './camp';
import { collisionNotice, dayLabel, sunView, deathCause, mapTitle, flashOn, GOOD_COLOUR, HIT_COLOUR, HIT_FLASH_SEC, landingCue, LANDING_CUE_SEC, SCRAPE_FLASH_SEC, SWITCH_FLASH_SEC, type TrainFocus } from './cues';
import { createWorldView } from './topdown/worldView';
import { createAudioBus } from './audio';
import { ApproachTracker, type ApproachCue, type ApproachTrain } from './approach';
import { heatBand, heatNotice, tickBucket } from './clock';
import { createStreamedOverlayGround, drawMapOverlay } from './topdown/mapOverlay';
import { createMinimap } from './minimap';
import { timetableText, townEta } from './townEta';
import { cabooseRearPeek, guardsInWorld, nearbyPlatformGuardIds, platformGuardIds, sightCones } from './guards';
import { climbPose, jumpLanding } from './roof';
import { CAR_HEIGHT } from './iso/worldScene';
import { createSummaryPanel, createSummaryTracker, type BestRun, type RunSummaryView } from './summary';
import { createStretchTracker, createTownLimitsTracker, stretchAt, type TownZone } from './stretches';
import { SIGN_TOP_Z, townLimitSigns } from './iso/towns';
import { createTicketPanel } from './poster';

/** Pixels per tile in the top-down debug view at zoom 1 (as before M4, so zoom values mean the same there). */
export type ViewMode = 'iso' | 'topdown';

const TOPDOWN_PX = 24;
/**
 * Committing to a train sets the run zoom until the run ends, aboard too (Devlin, 2026-10-10), and
 * the riding zoom comes back after it. Devlin picked 1.75 in the top-down view and 1 in iso;
 * `?runZoom=` overrides both for playtests. During the run the wheel and zoom keys move only
 * RUN_ZOOM_RANGE of the run zoom either side (`?runZoomRange=`, 0 locks it as before).
 */
export const RUN_ZOOM: Record<ViewMode, number> = { iso: 1, topdown: 1.75 };
/** How fast the shown zoom closes on its target, per second (about 0.7 s to settle). */
const ZOOM_RATE = 5;
/** A camera target this far away (a reset or a quick retry) snaps instead of easing. */
const SNAP_TILES = 30;
/**
 * Showing how close the horse is to the run's train (Devlin, 2026-10-11/12: on the far side it was
 * not clear how close you are to the car). `?distanceCue=world` (default) stretches the see-through
 * hole to the car side and makes the car edge glow (see iso/worldScene). `line` is the earlier
 * debug cue instead: a line over the car to the nearest point on its side with the gap in tiles,
 * far side in iso only. `off` shows neither.
 */
export type DistanceCueMode = 'world' | 'line' | 'off';
/** The line cue shows within this many tiles of the car side. */
export const DISTANCE_CUE_TILES = 8;
/** How long the ear stays over a guard that heard you. */
const HEARD_MS = 1800;
/** How long each heat gain notice stays, how many show at once, and how long an alarm pulses the screen edge. */
const HEAT_NOTICE_MS = 2500, HEAT_NOTICES = 4, ALARM_EDGE_MS = 2000;
/** Hoofbeats play while the riderless horse is within this many tiles of you, louder as it closes. */
export const HOOFBEAT_TILES = 25;
/** Seconds between hoofbeats: a gallop of three quick beats and a gap. */
const HOOF_RHYTHM = [0.09, 0.09, 0.27];
/** Hoofbeat volume while you ride, against 1 for the called horse right beside you. */
export const RIDE_HOOF_VOLUME = 0.3;
/** Stretch sign names show while the rider is within this many tiles of the sign. */
const SIGN_LABEL_TILES = 40;
/** Town law's "out in town" warning: from the run's count of ticks out on the train in town, null when not out there. */
function townSeenFor(config: { values: { townLaw?: { outsideSeenSec?: number }; sim: { tickRateHz: number } } }, run: { law?: { outsideTicks?: number } } | null): { left: number; seen: boolean } | null {
  const sec = config.values.townLaw?.outsideSeenSec;
  const n = run?.law?.outsideTicks ?? 0;
  if (sec === undefined || n <= 0) return null;
  const total = Math.max(1, sec * config.values.sim.tickRateHz);
  return { left: 1 - n / total, seen: n >= total };
}

/** The town-limits signs' label colour: the red of their band, lightened to read on sand. */
const TOWN_LIMITS_LABEL = 0xffa08a;


/** Numbers only the host knows, for the debug readout. */
export interface HostStats {
  fps: number;
  tickMs: number;
  seed: string;
  recentEvents: readonly string[];
}

export interface GameClient {
  readonly app: Application;
  /** This tick's commands from the keyboard. */
  poll(): Command[];
  /** After each sim step: record positions for interpolation and read the events. */
  afterTick(events: readonly SimEvent[]): void;
  /** Draw a frame `alpha` of the way from the previous tick to the current one. */
  render(alpha: number, host: HostStats): void;
  /** Forget held keys, e.g. after a modal dialog swallowed their keyup. */
  releaseKeys(): void;
  /** The sim jumped (a replay seek): drop interpolation and notices so nothing slides from the old tick. */
  reset(): void;
  /** Show a notice from the host (a save that could not be read, a reset save). */
  notify(text: string, kind: NoticeKind, ms: number): void;
  /**
   * How and where the player died, for the wanted poster: the last hit in `events` (this tick's,
   * read before `afterTick`) or else the last one seen, and the nearest town or the map's name.
   */
  describeDeath(events: readonly SimEvent[]): { cause: string; place: string };
  /** Where the rider is, in poster words ("near Town 2", "on Alpha Flats"). */
  describePlace(): string;
  /** True while the after-camp time-lapse plays: the host holds the sim still until it ends. */
  busy(): boolean;
}

export interface GameClientOptions {
  sim: Sim;
  map: MapDef;
  /** The map's render-only scenery, if it has any. */
  scenery?: SceneryDef | null;
  config: ResolvedConfig;
  /** Client options (`view`, `runZoom`, `runZoomRange`, `distanceCue`, `mute`) come from this query string; a replay passes the logged one. */
  search?: string;
  onExportLogs?(): void;
  onAddNote?(): void;
  /**
   * Watching a log: the keyboard only drives the view, `poll` always returns no commands, and the
   * controls line shows `replayControls` in place of the game keys.
   */
  replayControls?: string;
  /** The host's local leaderboard, best first, for the end-of-run summary. */
  bestRuns?(): readonly BestRun[];
  /** Buttons shown with the debug overlay (`), e.g. Reset save. */
  debugActions?: readonly { label: string; run(): void }[];
}

/**
 * How long the last few seconds of frames took, for the debug panel: the usual frame, the worst
 * one, and how many ran long enough to see (a stutter). What a tester on a slower PC can read out.
 */
export class FrameTimes {
  private readonly ms: number[] = [];
  private at = 0;
  constructor(private readonly keep = 300) {}
  add(ms: number): void {
    if (this.ms.length < this.keep) this.ms.push(ms); else this.ms[this.at] = ms;
    this.at = (this.at + 1) % this.keep;
  }
  /** Median and worst frame in milliseconds, and how many frames took over `longMs`. */
  stats(longMs = 33): { median: number; worst: number; long: number; frames: number } {
    const sorted = [...this.ms].sort((a, b) => a - b);
    return { median: sorted[sorted.length >> 1] ?? 0, worst: sorted[sorted.length - 1] ?? 0, long: sorted.filter((v) => v > longMs).length, frames: sorted.length };
  }
  text(longMs = 33): string {
    const s = this.stats(longMs);
    // Short enough for the debug panel's width on a laptop screen.
    return `frames: usual ${s.median.toFixed(1)} ms  worst ${s.worst.toFixed(0)}  over ${longMs} ms: ${s.long}/${s.frames}`;
  }
}

const WORLD_BACKGROUND = 0x1e2a1c;
/** The graphics level's frame cap applies at this zoom and farther out (Devlin, PR #83). */
const FAR_FPS_ZOOM = 0.7;

export async function createApp(): Promise<Application> {
  const app = new Application();
  // Always full resolution with smoothed edges: the graphics level (G, graphics.ts) lowers only the
  // ground and land, through LowResPass, so text, trains and figures stay sharp.
  await app.init({ resizeTo: window, background: WORLD_BACKGROUND, antialias: true, resolution: 1, autoDensity: true });
  document.body.appendChild(app.canvas);
  return app;
}

/** Show an error on the canvas, for a map that failed to load. */
export function showFatal(app: Application, message: string): void {
  app.stage.addChild(new Text({ text: message, style: { fill: '#ff8080', fontSize: 14, fontFamily: 'monospace' } })).position.set(8, 8);
}

export function createGameClient(app: Application, opts: GameClientOptions): GameClient {
  const { sim, map, config } = opts;
  const frameTimes = new FrameTimes();
  const params = new URLSearchParams(opts.search ?? location.search);
  // dev-only: dev flag ?runZoom=, ?runZoomRange=, ?distanceCue= (bake the decided defaults).
  const runZoomParam = Number(params.get('runZoom'));
  const runZoom = (mode: ViewMode) => clampZoom(runZoomParam > 0 ? runZoomParam : RUN_ZOOM[mode]);
  const runZoomRangeParam = params.get('runZoomRange');
  const runZoomRange = runZoomRangeParam !== null && Number(runZoomRangeParam) >= 0 ? Number(runZoomRangeParam) : RUN_ZOOM_RANGE;
  // Guards' sight cones: faint by default so you can read where they look, full with the debug
  // panel (`) or ?cones=on, hidden with ?cones=off.
  // dev-only: dev flag one-cue toggles ?cones= ?noiseRing= ?remembers= ?jumpCue= ?roofPeek= ?lostLootText= ?rideHoofbeats= ?edgeArrows= ?boostDust= ?trainNames= ?townEta= ?summary= (bake defaults).
  const conesParam = params.get('cones');
  const conesMode: 'faint' | 'on' | 'off' = conesParam === 'on' || conesParam === 'off' ? conesParam : 'faint';
  // The footstep ring aboard; ?noiseRing=off hides it.
  const noiseRingOn = params.get('noiseRing') !== 'off';
  // The lasting red eye over a guard that remembers you (ai.guardMemory, M6b); ?remembers=off hides it.
  const rememberBadgeOn = params.get('remembers') !== 'off';
  // On a roof: the landing marker for a jump (?jumpCue=on shows it), and the guards in the car under you
  // (?roofPeek=on shows them). Both off by default since Devlin's PR #36 playtest (2026-10-28).
  const jumpCueOn = params.get('jumpCue') === 'on';
  const roofPeekOn = params.get('roofPeek') === 'on';
  // C aboard: toggle crouch on each press (default), or ?crouch=hold to crouch only while C is held.
  // dev-only: options menu ?crouch=toggle|hold.
  const crouchMode: 'toggle' | 'hold' = params.get('crouch') === 'hold' ? 'hold' : 'toggle';
  // "LOST LOOT" over your head when a good mount spills loot; ?lostLootText=off hides it.
  const lostLootTextOn = params.get('lostLootText') !== 'off';
  // Hoofbeats while you ride, quieter than the called horse's: ?rideHoofbeats= scales them (0 is silent).
  const rideHoofParam = Number(params.get('rideHoofbeats') ?? 1);
  const rideHoofScale = Number.isFinite(rideHoofParam) && rideHoofParam >= 0 ? rideHoofParam : 1;
  // Edge arrows off the train. On an open line with towns they point at the next town, a countdown
  // as you ride, and only at the committed train and the switch candidate (Devlin, PR #34):
  // ?edgeArrows=town (default there), trains (every nearby train, the loop default) or both.
  const arrowsParam = params.get('edgeArrows');
  // Towns in the order the line reaches them; a line can run west (mapGen.line.direction).
  const towns = [...(opts.map.towns ?? [])].sort((a, b) => a.d - b.d);
  /** How far along the line (route `main`) the point nearest (x, y) is. */
  const lineRoute = opts.map.openLine ? opts.map.routes[0] : undefined;
  const alongLine = (x: number, y: number): number => {
    const { x: xs, y: ys, s: ds } = lineRoute!.samples;
    let best = Infinity, d = 0;
    for (let i = 0; i < xs.length; i += 2) {
      const e = (xs[i]! - x) ** 2 + (ys[i]! - y) ** 2;
      if (e < best) { best = e; d = ds[i]!; }
    }
    return d;
  };
  /** A town's name on screen (G6); `end` is the end of a line without an end town. */
  const townName = (id: string) => towns.find((t) => t.id === id)?.name ?? id;
  const placeName = (id: string) => id === 'end' ? 'END OF LINE' : townName(id).toUpperCase();
  // The last hit, for the poster's cause of death.
  let lastHit: Extract<SimEvent, { type: 'DamageDealt' }> | null = null;
  /** The rider's place in poster words: near the closest town on an open line, else on the map. */
  const describePlace = (): string => {
    const h = sim.state.world.horses[0]!;
    const p = sim.state.players[0]!, car = carOf(p.placement.frame);
    const at = car ? carToWorld(car, p.placement.x, p.placement.y) : { x: h.x, y: h.y };
    if (towns.length && lineRoute) {
      const d = alongLine(at.x, at.y);
      let best = 0;
      towns.forEach((t, i) => { if (Math.abs(t.d - d) < Math.abs(towns[best]!.d - d)) best = i; });
      return `near ${townName(towns[best]!.id)}`;
    }
    return `on ${opts.map.openLine ? 'the open line' : mapTitle(opts.map.id)}`;
  };
  // What the line clock counted down to, kept past the run's end for the expiry message.
  let lastClockTo: string | undefined;
  const edgeArrows: 'town' | 'trains' | 'both' = arrowsParam === 'town' || arrowsParam === 'trains' || arrowsParam === 'both' ? arrowsParam : towns.length ? 'town' : 'trains';
  const cueParam = params.get('distanceCue');
  const distanceCueMode: DistanceCueMode = cueParam === 'line' || cueParam === 'off' ? cueParam : 'world';
  const replay = opts.replayControls !== undefined;
  const b = config.values.boarding;
  const horseCfg = config.values.horse;
  const ex = config.values.extraction;
  const tickRateHz = config.values.sim.tickRateHz;

  // Toggles; the view can start top-down with ?view=topdown.
  // dev-only: dev flag ?view=topdown.
  let mode: ViewMode = params.get('view') === 'topdown' ? 'topdown' : 'iso';
  let zoom = DEFAULT_ZOOM;
  /** hud.stretchZoom `auto`: the zoom the view is easing to after riding into a stretch; a zoom key or the wheel drops it. */
  let autoZoomTo: number | null = null;
  // The debug panel and the minimap are alpha and debugging aids, so they start hidden
  // (Devlin, 2026-10-13): ` and M toggle them, and ?debug=on / ?minimap=on start them shown.
  // dev-only: dev flag ?debug=on and the debug readout (`).
  let showDebug = params.get('debug') === 'on';
  let zoomLocked = false, ridingZoom = zoom;
  // camera.scoutZoomOnlyStill: while riding, the view goes no farther out than this (0: no limit).
  let ridingFloor = 0;
  // Graphics level (G): resolution, and small ground detail hidden far out (graphics.ts).
  // Read from the page's own URL, not opts.search: a replay plays a log's options on this machine's graphics.
  let graphics = graphicsLevel();
  const fixedScale = urlRenderScale();
  // The ground and land's resolution (LowResPass); trains, figures and text stay at full.
  let groundRes = fixedScale ?? GRAPHICS_PRESETS[graphics].resolution;
  let autoRes = graphics === 'auto' && fixedScale === null ? new AutoResolution(groundRes) : null;
  const setResolution = (r: number) => { groundRes = r; };
  // A hidden tab stops drawing; its first frame back is a pause, not a slow frame.
  let skipFrameTime = false;
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { skipFrameTime = true; });
  // The zoom on screen eases toward `zoom`, so committing, the run ending and zoom keys never jump.
  let shownZoom = zoom;

  const items = config.values.items;
  const boostDustParam = Number(params.get('boostDust') ?? 1);
  // Where a jump can land on a car: doors (unless shut), platforms and side ladders (issue #60).
  const boardingTargetsOf = (car: CarPose) => {
    const t = sim.state.world.trains.find((q) => q.id === car.trainId);
    return t ? carBoardingTargets(config, car, t.cars, doorsClosed(sim.state, t)) : [];
  };
  const sceneContent = { catalog: carCatalog(config), cellTypes: config.values.cellTypes, items, outside: config.values.outside, boardingTargets: boardingTargetsOf, stretchSigns: config.values.hud.stretchSigns,
    townLimits: config.values.townLaw?.enabled ? { before: config.values.townLaw.limitsBeforeTiles, after: config.values.townLaw.limitsAfterTiles } : null,
    roof: { ...config.values.outside.roof, hasLadder: (trainId: string, index: number, end: 'front' | 'rear') => {
      const t = sim.state.world.trains.find((q) => q.id === trainId);
      return !!t && trainLadders(config, t.cars).some((l) => l.car === index && l.end === end);
    }, sideLadders: (trainId: string, index: number) => {
      const t = sim.state.world.trains.find((q) => q.id === trainId);
      return t ? trainSideLadders(config, t.cars, t.id).filter((l) => l.car === index) : [];
    } },
    boostDust: Number.isFinite(boostDustParam) && boostDustParam >= 0 ? boostDustParam : 1 };
  const search = config.values.verbs.search;
  // Train names on the off-screen arrows and prompts: hidden by default (`hud.showTrainNames`, G17); `?trainNames=on` or `off` overrides.
  const namesParam = params.get('trainNames');
  const showNames = namesParam === 'on' || (namesParam !== 'off' && config.values.hud.showTrainNames);
  // The next-town ETA line under the clock: hidden by default since the PR #47 playtest (`hud.showTownEta`); `?townEta=on` or `off` overrides.
  const etaParam = params.get('townEta');
  const showTownEta = etaParam === 'on' || (etaParam !== 'off' && config.values.hud.showTownEta);
  const trainName = (id: string) => {
    const t = sim.state.world.trains.find((q) => q.id === id);
    return showNames && t ? config.values.trains[t.type]?.name ?? null : null;
  };
  const itemName = (id: string) => items[id]?.name ?? id;

  // Isometric scenes.
  const scenery = opts.scenery ?? null;
  // Grass and scrub land differently on every load; ?groundSeed= repeats a layout, ?groundCover=off drops it.
  // dev-only: dev flag ?groundCover=off, ?groundSeed=.
  const groundSeed = params.get('groundCover') === 'off' ? null : Number(params.get('groundSeed')) || Math.floor(Math.random() * 2 ** 32);
  const isoWorld = createWorldScene(map, sceneContent, scenery, groundSeed, (ctx) => app.renderer.graphicsContext.updateGpuContext(ctx));
  isoWorld.farDetailZoom = GRAPHICS_PRESETS[graphics].farDetailZoom;
  const groundPass = new LowResPass(app.renderer, isoWorld.root, isoWorld.back.ground, WORLD_BACKGROUND);
  const landPass = new LowResPass(app.renderer, isoWorld.root, isoWorld.back.land, null);
  // The frame cap (J, separate from the level; Devlin, PR #83): 30 fps from FAR_FPS_ZOOM
  // (0.7x) out, riding included. Auto keeps working under it, aiming for a steady 30.
  let capFps = frameCap();
  let capped = false;
  // Top-down debug view.
  const topdown = new Container();
  // Drawn the first time the top-down view shows: on a long map it is hundreds of thousands of shapes.
  const topdownOverlay = new Container();
  let topdownDrawn = false;
  // A streamed map's ground is drawn near the view only.
  const overlayGround = isoWorld.tiles.streamed ? createStreamedOverlayGround(map, isoWorld.tiles, scenery) : null;
  const topdownView = createWorldView(sceneContent);
  topdown.addChild(topdownOverlay, topdownView.layer);
  const overlay = createScreenOverlay();
  const minimap = createMinimap(map, scenery, isoWorld.tiles);
  // dev-only: options menu ?minimap=on (or decide with the HUD redesign).
  minimap.root.visible = params.get('minimap') === 'on';
  app.stage.addChild(isoWorld.root, topdown, overlay.root, minimap.root);
  const hud = createHud();
  // Placeholder sounds: countdown ticks, heat gains, the alarm sting and expiry. U or ?mute=1 mutes.
  // dev-only: options menu ?mute=1.
  const audio = createAudioBus(window, params.get('mute') === '1');
  let lastTick: number | null = null;
  let lastClosed = new Set<string>();
  // "doors shut 23 s" (or "doors shut" for the session) for a train a cash-out closed, else null.
  const doorsShutText = (t: TrainState): string | null => {
    if (!doorsClosed(sim.state, t)) return null;
    const until = t.doorsClosed!.untilTick;
    return until === null ? 'doors shut' : `doors shut ${Math.ceil((until - sim.state.tick) / tickRateHz)} s`;
  };
  // Volumes and how often the countdown ticks: `audio` in game.json, e.g. ?set=audio.tickVolume=0.3.
  const audioCfg = config.values.audio;
  // Warning that a train is about to come into view: rumble, a distant whistle, an edge glow
  // (`trainApproach` in game.json, e.g. ?set=trainApproach.triggerTiles=60, ?set=trainApproach.edgeGlow.enabled=true).
  const approachCfg = config.values.trainApproach;
  const approach = new ApproachTracker(approachCfg);
  // The inventory panel (I): what you carry, numbered so 1 to 9 drop that item.
  let inventoryOpen = false;

  const onView = (a: ViewAction) => {
    if (a === 'zoomIn' || a === 'zoomOut') {
      const dir = a === 'zoomIn' ? 1 : -1;
      autoZoomTo = null;
      zoom = zoomLocked ? stepRunZoom(zoom, dir, runZoom(mode), runZoomRange) : Math.max(ridingFloor, stepZoom(zoom, dir));
    }
    else if (a === 'toggleView') { mode = mode === 'iso' ? 'topdown' : 'iso'; if (zoomLocked) zoom = runZoom(mode); }
    else if (a === 'toggleMapOverlay') { const o = mode === 'iso' ? isoWorld.mapOverlay : topdownOverlay; o.visible = !o.visible; }
    else if (a === 'toggleZones') isoWorld.zoneOverlay.visible = topdownView.zones.visible = !topdownView.zones.visible;
    else if (a === 'toggleDebug') showDebug = !showDebug;
    else if (a === 'toggleMinimap') minimap.root.visible = !minimap.root.visible;
    else if (a === 'toggleInventory') inventoryOpen = !inventoryOpen;
    else if (a === 'toggleMute') audio.muted = !audio.muted;
    else if (a === 'tickets') openTickets();
    else if (a === 'cycleGraphics') {
      graphics = nextGraphicsLevel(graphics);
      saveGraphicsLevel(graphics);
      const preset = GRAPHICS_PRESETS[graphics];
      isoWorld.farDetailZoom = preset.farDetailZoom;
      autoRes = graphics === 'auto' && fixedScale === null ? new AutoResolution(preset.resolution) : null;
      if (fixedScale === null) setResolution(preset.resolution);
      show(`Graphics: ${GRAPHICS_LABELS[graphics]}${fixedScale !== null ? ' · ground resolution fixed by ?renderScale=' : ''}`, 'info', 2500);
    }
    else if (a === 'toggleFrameCap') {
      capFps = capFps ? 0 : FRAME_CAP_FPS;
      saveFrameCap(capFps > 0);
      show(capFps ? `Frame cap: ${capFps} fps when zoomed out` : 'Frame cap: off', 'info', 2500);
    }
    else if (a === 'addNote') { if (opts.onAddNote) { opts.onAddNote(); keyboard.release(); } }
    else if (opts.onExportLogs) { opts.onExportLogs(); keyboard.release(); }
  };
  // O toggles the active view's map overlay. The top-down one starts on (it is that view's only
  // terrain); the iso one starts off, since the iso view draws the ground and track itself.
  const keyboard = new KeyboardSource(onView);
  addEventListener('wheel', (e) => {
    const z = zoom * (e.deltaY > 0 ? 0.9 : 1 / 0.9);
    autoZoomTo = null;
    zoom = zoomLocked ? clampRunZoom(z, runZoom(mode), runZoomRange) : Math.max(ridingFloor, clampZoom(z));
  }, { passive: true });
  const mapper = new InputMapper();
  const roofCfg = config.values.outside.roof;
  const interp = new Interpolator();
  interp.push(sim.state, sim.cars(), roofCfg.climbTicks);

  const carOf = (frame: string) => {
    const f = parseCarFrame(frame);
    return f ? sim.cars().find((c) => c.trainId === f.trainId && c.index === f.car) ?? null : null;
  };
  const ctx: MapContext = {
    get steering() { return horseCfg.steering; },
    // Aboard (a car frame) WASD walks; on the horse it rides. Extracting is aboard too.
    get aboard() { return sim.state.players[0]!.placement.frame !== 'world'; },
    keyDirToWorld(dx, dy) {
      if (mode === 'iso') return keyDirToWorld(dx, dy);
      const n = Math.hypot(dx, dy);
      return n === 0 ? [0, 0] : [dx / n, dy / n];
    },
    keyDirToCar(dx, dy) {
      // Both views show the car at its real angle in the world, so turn the key's world direction into the car's axes.
      const car = carOf(sim.state.players[0]!.placement.frame);
      if (!car) return null;
      return worldDirToCar(...ctx.keyDirToWorld(dx, dy), car);
    },
    commitTarget: () => commitTarget(sim.state, sim.map, config, sim.state.world.horses[0]!),
    switchTarget: () => switchTarget(sim.state, sim.map, config, sim.state.world.horses[0]!),
    carriedCount: () => sim.state.run?.players[sim.state.players[0]!.id]?.carried.length ?? 0,
    inventoryOpen: () => inventoryOpen,
    crouchMode,
    crouched: () => sim.state.run?.players[sim.state.players[0]!.id]?.crouched ?? false,
    // At the foot or the top of a ladder, E climbs it (not while already climbing).
    climbable: () => {
      const p = sim.state.players[0]!, rp = sim.state.run?.players[p.id];
      return !!rp && !rp.climb && !rp.air && (ladderInReach(sim.state, config, p) !== null || hatchInReach(sim.state, config, p) !== null || sideLadderInReach(sim.state, config, p) !== null);
    },
  };

  // Notices from events: the last rejection, jump result or run end.
  let notice = '', noticeKind: NoticeKind = 'info', noticeUntil = 0;
  // When the last crash and landing happened (performance.now ms), for their flashes and banner.
  let hitAt = -Infinity, hitFlashSec = HIT_FLASH_SEC, landing: { result: 'perfect' | 'good'; at: number } | null = null;
  // When the run last committed or switched trains, for that train's gold flash.
  let switchedAt = -Infinity;
  const show = (text: string, kind: NoticeKind, ms: number) => { notice = text; noticeKind = kind; noticeUntil = performance.now() + ms; };
  // Heat gains get their own small list under the heat meter, so each one is readable.
  let heatNotices: { text: string; until: number }[] = [], alarmAt = -Infinity;
  const wantedOnExpiry = config.values.outcomePolicy.expired.wantedDelta;
  const wantedCfg = config.values.wanted;
  // Commands the client adds itself (the summary's Quick retry button), sent with the next poll.
  let queued: Command[] = [];
  // The mouse on the canvas, and a click waiting to throw a rock there (core loop PR, Devlin's
  // PR #68 playtest: point and click, ahead of combat).
  let mouse: { x: number; y: number } | null = null, clicked = false;
  if (!replay) {
    app.canvas.addEventListener('pointermove', (e) => { mouse = { x: e.offsetX, y: e.offsetY }; });
    app.canvas.addEventListener('pointerleave', () => { mouse = null; });
    app.canvas.addEventListener('pointerdown', (e) => { if (e.button === 0) { mouse = { x: e.offsetX, y: e.offsetY }; clicked = true; } });
  }
  // Stretches of an open line (G10a): the banner on the way in, the zoom limit, and where a run went.
  const stretchList = map.stretches ?? [];
  const hudCfg = config.values.hud;
  const stretches = createStretchTracker(stretchList, { bannerSec: hudCfg.stretchBannerSec, zoom: hudCfg.stretchZoom, zoomOut: hudCfg.stretchZoomOut, easeSec: hudCfg.stretchZoomEaseSec });
  // Town limits (town law): a banner on the way in (Devlin, PR #92) and the town's name over each limits sign.
  const limitSigns = sceneContent.townLimits ? townLimitSigns(map, sceneContent.townLimits) : [];
  const townZones: TownZone[] = [];
  for (const sg of limitSigns) {
    if (sg.which !== 'near') continue;
    const far = limitSigns.find((o) => o.town === sg.town && o.which === 'far');
    if (far) townZones.push({ id: sg.town, name: sg.name, x0: Math.min(sg.at.x, far.at.x), x1: Math.max(sg.at.x, far.at.x) });
  }
  const townLimits = createTownLimitsTracker(townZones, hudCfg.stretchBannerSec);
  const placeOf = () => { const h = sim.state.world.horses[0]; return h ? stretchAt(stretchList, h.x)?.name ?? null : null; };
  let runFrom: string | null = null;
  // T at a town (camp on a map with no towns): the tickets out of the territory (roguelite life).
  const ticketPanel = createTicketPanel();
  const openTickets = () => {
    if (ticketPanel.open) return ticketPanel.hide();
    const tickets = config.values.life.tickets, p = sim.state.players[0]!;
    if (replay || tickets.length === 0) return;
    if (isPractice(config)) return show('Practice: no tickets out', 'warn', 2000);
    if (sim.state.run) return show(`Finish this robbery first: tickets are bought ${towns.length ? 'at a town' : 'at camp'}`, 'warn', 2000);
    if (towns.length ? !campView(sim.state, sim.map, config, p).town : !p.campedAt) return show(towns.length ? 'Ride into a town to buy a ticket out at its station' : 'Make camp first (hold C well off the line) to buy a ticket out', 'warn', 2500);
    keyboard.release();
    ticketPanel.show(tickets, sim.state.persistent.bank, (id) => { queued.push({ type: 'buyTicket', ticket: id }); });
  };
  // The end-of-run summary (phase 2 M5); not while watching a log, and ?summary=off hides it.
  const summaryTracker = createSummaryTracker((id) => items[id]?.name ?? id);
  // A finished summary waits `hud.summaryDelaySec` so the mount, LOST LOOT and banked notices can be read first (issue #79).
  const summaryDelayMs = config.values.hud.summaryDelaySec * 1000;
  const lostLootSec = config.values.hud.lostLootSec;
  let pendingSummary: { view: RunSummaryView; at: number } | null = null;
  const summary = replay || params.get('summary') === 'off' ? null : createSummaryPanel({
    tickRateHz, maxWantedLevel: wantedCfg.maxLevel, perHeatRoll: wantedCfg.perHeatRoll, quickRetry: config.values.playtest.quickRetry,
    onRetry: () => { queued.push({ type: 'quickRetry' }); }, bestRuns: opts.bestRuns,
  });
  // Debug overlay buttons from the host (Reset save), shown with the debug readout.
  const debugBar = document.createElement('div');
  debugBar.style.cssText = 'position:fixed;left:8px;bottom:8px;display:none;gap:6px;z-index:2';
  for (const a of replay ? [] : opts.debugActions ?? []) {
    const b = document.createElement('button');
    b.textContent = a.label;
    b.style.cssText = 'font:12px monospace;padding:4px 8px';
    b.addEventListener('click', (ev) => { keyboard.release(); a.run(); (ev.currentTarget as HTMLButtonElement).blur(); });
    debugBar.appendChild(b);
  }
  document.body.appendChild(debugBar);
  // Hoofbeats: when the next one is due (performance.now ms) and where in the rhythm it is.
  let hoofAt = 0, hoofStep = 0;
  const sideName = (side: string) => side === 'left' ? 'left' : 'right';
  // When each guard last heard the player (performance.now ms): an ear shows over its head for a moment.
  const heardAt = new Map<number, number>();
  // Items lost to the last throw off, for its notice.
  let lostOnThrow: string[] = [], lostValue = 0, fallShare = 0;
  // The last good mount's spill, for the "LOST LOOT" floater over the rider.
  let spilled: { detail: string; at: number; title?: string; what?: string } | null = null;
  // Where the last distraction rock landed (car frame) and when, for its ring.
  let thrownAt: { car: number; x: number; y: number; at: number } | null = null;
  // The loot total in the top right after getting off the train with loot (`hud.lootTotalSec`), and the item count it shows.
  let lootTotal: { title: string; detail: string; at: number } | null = null, carriedCount = 0;
  let caughtTook: Extract<SimEvent, { type: 'RunEnded' }> | null = null;
  // After making camp with the day clock on: the sun runs through dusk and night to dawn (`day.campTimelapseSec`).
  let timelapse: { at: number; from: number } | null = null;
  const timelapseMs = (dayClockOn(config) ? config.values.day.campTimelapseSec : 0) * 1000;
  // Stakes PR: a bank place's name on screen, and what a run's end did with the loot.
  const bonusText = (m: number) => m > 1 ? ` (x${Math.round(m * 100) / 100} wanted bonus)` : '';
  const tookText = (e: Extract<SimEvent, { type: 'RunEnded' }>) => e.stashed > 0
    ? `$${e.stashed} in your saddlebag${bonusText(e.lootMultiplier)}: get well off the line and hold C to make camp and stash it`
    : `$${e.cashOut} ${e.practice ? '(practice: not banked)' : 'banked'}${bonusText(e.lootMultiplier)}`;
  const lootTotalSec = config.values.hud.lootTotalSec;
  const bankAtCamp = config.values.bank.atCamp;
  // What the player just hit: blocked ground beside the horse, or (on a ledge) beside the player on the car.
  const obstacleHit = () => {
    const p = sim.state.players[0]!, car = carOf(p.placement.frame);
    if (car) { const at = carToWorld(car, p.placement.x, p.placement.y); return isoWorld.obstacleAt(at.x, at.y, config.values.outside.scrape.glanceTiles + 0.5); }
    const h = sim.state.world.horses[0]!;
    return isoWorld.obstacleAt(h.x, h.y, HORSE_RADIUS + 0.25);
  };
  let dayEndCause: 'died' | 'camp' | 'home' | 'dusk' | 'endDay' | 'nightfall' | 'life' = 'died';
  let campNight: Extract<SimEvent, { type: 'LootStashed' }> | null = null;
  // What dying took (saddlebag, stash), folded into the death notice so the day-start notice doesn't hide it.
  let lostOnDeath: string[] = [];
  const noticeFor = (e: SimEvent) => {
    if (e.type === 'CommandRejected' && e.command === 'camp') {
      const v = campView(sim.state, sim.map, config, sim.state.players[0]!);
      show(e.reason === 'too close to the line' ? `Too close to the line to camp: ${Math.floor(v.distance)} of ${Math.ceil(v.need)} tiles${v.cover ? '' : ' (cover lets you camp closer)'}`
        : e.reason === 'bad ground' ? 'Too wet to camp here: find dry ground away from water and mud'
        : e.reason === 'train sees you' ? 'The train you robbed can see you: get out of its sight or into cover'
          : e.reason === 'moving' ? 'Stop the horse to make camp' : e.reason === 'already camped' ? 'You are already camped here: ride off to break camp'
            : e.reason === 'run active' ? 'Not with a train committed: Esc first' : e.reason === 'not mounted' ? 'Make camp from the horse' : 'Making camp is turned off', 'warn', 2500);
    }
    else if (e.type === 'CommandRejected' && e.command === 'buyTicket') show(e.reason === 'not at camp' ? 'Make camp first to buy a ticket out' : e.reason === 'cannot afford' ? 'Not enough in the bank for that ticket' : `Ticket: ${e.reason}`, 'warn', 2000);
    else if (e.type === 'CommandRejected' && e.reason === 'nightfall') show('Night has fallen: no more trains today. Make camp', 'warn', 2000);
    else if (e.type === 'CommandRejected') show(`${e.command}: ${e.reason}`, 'bad', 1500);
    else if (e.type === 'BoardingAttempt' && e.result !== 'fail') {
      landing = { result: e.result, at: performance.now() };
      show(`jump ${e.attempt}: ${landingCue(e.result).notice}`, e.result === 'perfect' ? 'good' : 'warn', 2500);
    } else if (e.type === 'BoardingAttempt') show(`jump ${e.attempt}: fail - thrown clear`, 'bad', 2000);
    else if (e.type === 'DamageDealt' && e.cause === 'collision') {
      // A scrape inside a crash's flash keeps the longer flash.
      const now = performance.now(), sec = e.kind === 'scrape' ? SCRAPE_FLASH_SEC : HIT_FLASH_SEC;
      if (now - hitAt > hitFlashSec * 1000 || sec > hitFlashSec) { hitAt = now; hitFlashSec = sec; }
      // Aboard, the only collision is a trackside rock scraping you on a ledge.
      const ledge = e.against === 'obstacle' && !!carOf(sim.state.players[0]!.placement.frame);
      show(collisionNotice(e.against, e.kind, e.amount, e.against === 'obstacle' ? obstacleHit() : undefined, ledge), 'bad', ledge ? 2500 : e.kind === 'scrape' ? 1000 : 2000);
    }
    else if (e.type === 'RunStarted') {
      switchedAt = performance.now();
      if (!e.resumed) runFrom = placeOf();
      summary?.hide();
      pendingSummary = null;
      if (e.resumed) show('Back on the train you left: clock and meter carried over', 'info', 2000);
      else if (e.practice) show(`Practice run at wanted level ${e.wantedLevel}: nothing is saved`, 'info', 2500);
    }
    else if (e.type === 'TrainSwitched') { switchedAt = performance.now(); show(config.values.commit.autoSwitch ? 'Switched to the closer train' : 'Switched train', 'info', 1500); }
    else if (e.type === 'HeatChanged') {
      const now = performance.now();
      heatNotices = [...heatNotices.filter((n) => n.until > now), { text: heatNotice(e.delta, e.cause), until: now + HEAT_NOTICE_MS }].slice(-HEAT_NOTICES);
      if (e.cause === 'alarmRaised') { alarmAt = now; audio.play('alarm', audioCfg.volume); } else audio.play('heat', audioCfg.volume);
    } else if (e.type === 'RunEnded' && e.outcome === 'expired') {
      audio.play('expired', audioCfg.volume);
      // The next-town clock names the town the train pulled into (RunEnded.town).
      const to = e.town ?? lastClockTo;
      const why = e.endOfLine || to === 'end' ? 'The train reached the end of the line' : to ? `The train pulled into ${townName(to)}` : "Time's up";
      show(`${why}: run expired${wantedOnExpiry ? `, wanted level ${wantedOnExpiry > 0 ? '+' : ''}${wantedOnExpiry}${e.practice ? ' (practice: not saved)' : ''}` : ''}`, 'bad', 3500);
    } else if (e.type === 'RunEnded' && e.outcome === 'extracted') {
      // A good mount's spill comes in the same tick: keep it in the notice and under LOST LOOT, so the loss is readable (issue #79).
      const justSpilled = spilled && spilled.what && performance.now() - spilled.at < 100 ? spilled : null;
      const got = e.cashOut + e.stashed;
      show(justSpilled ? `Extracted: ${tookText(e)}. Lost ${justSpilled.what} on the landing` : `Extracted! ${tookText(e)}`, justSpilled ? 'warn' : 'good', justSpilled ? 4500 : 4000);
      if (justSpilled) spilled = { ...justSpilled, detail: `${justSpilled.detail}\nkept $${got}` };
      if (got > 0) lootTotal = { title: `LOOT: $${got}`, detail: `extracted with ${carriedCount} item${carriedCount === 1 ? '' : 's'}${bonusText(e.lootMultiplier)}`, at: performance.now() };
    }
    else if (e.type === 'RunEnded' && e.outcome === 'cashedOut') {
      const got = e.cashOut + e.stashed;
      if (got > 0) lootTotal = { title: `LOOT: $${got}`, detail: `got away with ${carriedCount} item${carriedCount === 1 ? '' : 's'}${bonusText(e.lootMultiplier)}`, at: performance.now() };
      const c = config.values.cashOut;
      show(`Got away: ${tookText(e)}${!c.closeDoors ? '' : c.doorsReopenSec > 0 ? `. That train has shut its doors for ${c.doorsReopenSec} s` : '. That train has shut its doors for good'}`, 'good', 4000);
    }
    // The caught notice waits for PersistentChanged (right after), which has the wanted change.
    else if (e.type === 'RunEnded' && e.outcome === 'caught') caughtTook = e;
    else if (e.type === 'PersistentChanged' && e.outcome === 'caught') {
      const d = e.after.wantedLevel - e.before.wantedLevel;
      const kept = caughtTook && caughtTook.cashOut + caughtTook.stashed > 0 ? `, ${tookText(caughtTook)}` : ', loot lost';
      show(`Caught: thrown off and the doors shut. Run over${kept}${e.practice ? ' (practice: nothing saved)' : d ? `, wanted level ${d > 0 ? '+' : ''}${d}` : ''}`, 'bad', 3500);
    }
    // Stakes PR: the saddlebag stashes at camp and banks on the stage home, spills in crashes and is lost if you die.
    else if (e.type === 'LootBanked') {
      show(`Banked $${e.value} ${e.place === 'camp' ? 'at camp' : `taking the stage home from ${townName(e.place)}`}${e.practice ? ' (practice: not saved)' : ''}`, 'good', 3500);
      lootTotal = { title: `BANKED: $${e.value}`, detail: `${e.items} item${e.items === 1 ? '' : 's'} from ${e.runs} robber${e.runs === 1 ? 'y' : 'ies'}`, at: performance.now() };
    }
    else if (e.type === 'SaddlebagLost') {
      // Lost by dying or to the night: said in the day-start notice that follows in the same tick.
      if (e.cause === 'died') lostOnDeath.push(`your saddlebag ($${e.value})`);
      else if (e.cause === 'nightfall') lostOnDeath.push(`$${e.value} from your saddlebag`);
      else show(`Crash! $${e.value} spilled from your saddlebag`, 'bad', 3000);
    }
    else if (e.type === 'LootStashed') campNight = e;
    else if (e.type === 'StashLost') lostOnDeath.push(`your stash ($${e.value})`);
    // G8 day clock: dusk brings out the day's last train; nightfall ends the trains for the day.
    else if (e.type === 'DuskStarted') show(e.lastTrain ? 'Dusk: the last train of the day is out, marked LAST TRAIN. Richer, better guarded' : 'Dusk: the light is going', 'warn', 4000);
    else if (e.type === 'Nightfall') show(e.onRun ? 'Nightfall: finish this robbery, then make camp' : `Nightfall: no more trains. Make camp within ${Math.round(e.graceSec)} s or lose part of your saddlebag`, 'warn', 4500);
    else if (e.type === 'DayEnded') {
      dayEndCause = e.cause;
      if ((e.cause === 'camp' || e.cause === 'home') && timelapseMs > 0 && !replay) timelapse = { at: performance.now(), from: dayClock(config, sim.state.players[0]!).minutes };
    }
    // A life that ended gets the host's poster or notice instead.
    else if (e.type === 'LifeEnded') dayEndCause = 'life';
    else if (e.type === 'DayStarted') {
      const day = `Day ${e.day}${config.values.life.days > 0 ? ` of ${config.values.life.days}` : ''}`;
      if (dayEndCause === 'camp') {
        const n = campNight;
        campNight = null;
        const heal = config.values.bank.campHeals ? 'health refilled' : `camps don't heal (health ${Math.round(e.health)})`;
        const night = !n ? '' : `${n.value > 0 ? `$${n.value} into your stash, ` : ''}supplies -$${n.paid}${n.paid < n.fee ? ' (all you had)' : ''}, stash $${n.stash} (lost if you die). `;
        show(`Made camp: ${night}${heal}. ${day} starts`, n && n.paid < n.fee ? 'warn' : 'good', 5000);
      }
      else if (dayEndCause === 'home') show(`Took the stage home: everything banked, health refilled. ${day} starts`, 'good', 4500);
      else if (dayEndCause === 'nightfall') show(`${lostOnDeath.length ? `Night caught you in the open: lost ${lostOnDeath.join(' and ')}. ` : ''}The night passes where you stopped (no healing). ${day} starts at dawn`, lostOnDeath.length ? 'bad' : 'info', lostOnDeath.length ? 5000 : 4000);
      else if (dayEndCause === 'dusk') show(`Dusk: that was the day's last train. Health refilled, ${day.toLowerCase()} starts`, 'good', 4000);
      else if (dayEndCause === 'endDay') show(`Day ended (K): day ${e.day} starts, health refilled`, 'info', 3000);
      else if (dayEndCause === 'died') {
        const lost = lostOnDeath.length ? `. Lost with you: ${lostOnDeath.join(' and ')}` : '';
        show(`You died${lost}. Day ${e.day} starts back at the spawn, health refilled`, 'bad', lostOnDeath.length ? 5000 : 3500);
      }
      lostOnDeath = [];
    }
    else if (e.type === 'WantedDecayed') show(`New day: wanted level ${e.from} → ${e.to} (${e.rule === 'per-quiet-day' ? 'a quiet day' : 'a day passed'})${e.practice ? ' (practice: not saved)' : ''}`, 'good', 3500);
    else if (e.type === 'RunEnded') show(e.outcome === 'died' ? 'You died - back to the spawn' : e.retry ? 'Quick retry: catch the train' : 'Run cancelled', e.outcome === 'died' ? 'bad' : 'info', 2500);
    else if (e.type === 'LootPickedUp') show(`+ ${itemName(e.item)}: $${e.value}, weight ${e.weight}`, 'good', 1800);
    else if (e.type === 'LootRefused') show(`${e.reason === 'too heavy' ? 'Too heavy' : 'Carrying too many items'}: ${itemName(e.item)} stays. X drops your last item`, 'bad', 2500);
    else if (e.type === 'LootRevealed') show(`Found ${itemName(e.item)}: hold E again to take it`, 'good', 1800);
    else if (e.type === 'LootDropped') show(`Dropped ${itemName(e.item)}`, 'info', 1500);
    else if (e.type === 'SearchCancelled' && e.reason === 'moved away') show('Search lost: you moved away', 'warn', 1500);
    else if (e.type === 'HorseWhistled') {
      audio.play('whistle');
      show(`You whistle: your horse comes up the ${sideName(e.side)} side`, 'info', 2500);
    } else if (e.type === 'HorseSideChanged') { audio.play('whistle'); show(`You whistle: your horse crosses to the ${sideName(e.to)} side`, 'info', 2000); }
    else if (e.type === 'HorseArrived') show(`Your horse is alongside on the ${sideName(e.side)}: get to a door and Space to jump`, 'good', 2500);
    else if (e.type === 'HorseDeparted') show(`Your horse drops back. F whistles again in ${e.cooldownSec.toFixed(0)} s`, 'warn', 2500);
    else if (e.type === 'HorseBlocked') show(`${e.reason === 'no path' ? 'Your horse cannot find a way to you' : 'Your horse is stuck'}: cross to the other side of the car and whistle (F)`, 'bad', 4000);
    else if (e.type === 'MountAttempt' && e.result === 'fail') show(`mount ${e.attempt}: fail - you slip back aboard`, 'bad', 2000);
    else if (e.type === 'MountAttempt' && e.result !== 'fail') {
      landing = { result: e.result, at: performance.now() };
      show(`mount ${e.attempt}: ${e.result === 'perfect' ? 'PERFECT - clean getaway' : 'good - you lose some loot'}`, e.result === 'perfect' ? 'good' : 'warn', 2500);
    } else if (e.type === 'LootSpilled') {
      const what = e.items.length ? `${e.items.map(itemName).join(', ')} ($${e.value})` : `${Math.round(config.values.extraction.spillShare * 100)}% of your loot ($${e.value})`;
      show(`Spilled ${what}`, 'warn', 2500);
      spilled = { detail: `-${what}`, what, at: performance.now() };
    }
    else if (e.type === 'PlayerSpotted') show('Spotted! A guard saw you', 'warn', 2000);
    else if (e.type === 'GuardLostTrack') show('A guard lost you and is searching', 'good', 2000);
    else if (e.type === 'GuardStateChanged' && e.to === 'alert') show(config.values.ai.guardCatch === 'thrown-off' ? 'Alarm! A guard is coming for you' : 'Alarm! A guard raised the alarm', 'bad', 2200);
    else if (e.type === 'GuardStateChanged' && e.to === 'suspicious' && e.cause === 'noise') {
      heardAt.set(e.guard, performance.now());
      // Up on a roof the guard below is out of sight, so say so.
      if (sim.state.players[0]!.placement.layer === 'roof') show('A guard below heard you on the roof', 'warn', 2000);
    }
    else if (e.type === 'LawArrived') show(`${townName(e.town)}: ${e.lawmen} lawmen are stepping on as the cars pass the platform. Hide or get off`, 'bad', 3500);
    else if (e.type === 'LawLeft') show(`The law stepped off at ${townName(e.town)}: you're through. Next stop ${placeName(sim.state.run?.clockTo ?? 'end')}`, 'good', 3000);
    else if (e.type === 'LawSawYou') show(`The law saw you out on the train in ${townName(e.town)}: get inside or get off`, 'bad', 2500);
    else if (e.type === 'CommitDeclined') show('Not this one: ride out of range and back to be asked again (E still commits)', 'info', 2000);
    else if (e.type === 'ThrownOff') { hitAt = performance.now(); hitFlashSec = HIT_FLASH_SEC; lostOnThrow = []; show('A guard threw you off the train!', 'bad', 2500); }
    else if (e.type === 'FellOff') {
      hitAt = performance.now(); hitFlashSec = HIT_FLASH_SEC; lostOnThrow = [];
      fallShare = e.cause === 'rock' ? config.values.ai.fellLootShare : config.values.ai.roofFallLootShare;
      const heard = e.cause !== 'rock' && config.values.outside.roof.fallAlert.enabled ? ' The guards nearby heard you fall' : '';
      show(`${e.cause === 'jump' ? 'Bad jump: you fell off the train!' : e.cause === 'slip' ? 'You slipped off the roof!' : 'A rock knocked you off the ledge!'}${heard}`, 'bad', 2500);
    }
    else if (e.type === 'Climbed' && e.end === 'hatch') show(e.to === 'roof' ? 'Out through the hatch onto the roof' : 'Dropped in through the hatch: that was loud', e.to === 'roof' ? 'info' : 'warn', 1800);
    else if (e.type === 'DistractionThrown') {
      thrownAt = { car: e.car, x: e.x, y: e.y, at: performance.now() };
      show(`${e.heard ? `Rock thrown: ${e.heard} guard${e.heard === 1 ? '' : 's'} went to look` : 'Rock thrown: no guard heard it'}  ·  ${e.left} left`, e.heard ? 'good' : 'info', 2000);
    }
    else if (e.type === 'Climbed') show(e.to === 'roof' ? 'On the roof: guards inside cannot see you. Space jumps the gaps, E at a ladder climbs down' : 'Climbed down', 'info', e.to === 'roof' ? 3000 : 1200);
    else if (e.type === 'RoofLanded' && e.on === 'roof') { if (e.jumped) show('Clean jump', 'good', 1200); }
    else if (e.type === 'RoofLanded') {
      const fa = config.values.outside.roof.fallAlert;
      const heard = fa.enabled && fa.landedCar ? '. The guards in this car heard you land' : '';
      show(`${e.jumped ? 'Short jump' : 'Off the end of the roof'}: you dropped onto the ${e.on}${heard}${e.jumped ? '. Run (Shift) to clear the gap' : ''}`, 'warn', 2500);
    }
    else if (e.type === 'RoofSlipped') show('Slipping! Push away from the edge to lean into the curve', 'bad', 1500);
    else if (e.type === 'RoofRecovered') show('Caught your balance', 'good', 1200);
    else if (e.type === 'GuardClimbing' && e.to === 'roof') show('A guard is climbing up to check the roof!', 'warn', 2500);
    else if (e.type === 'GuardSlipped') show('A guard slipped on the curve!', 'good', 1500);
    else if (e.type === 'GuardJumped') show(e.short ? 'A guard jumped after you and came down short!' : 'A guard jumped across after you!', e.short ? 'good' : 'warn', 1800);
    else if (e.type === 'LootLost') {
      lostOnThrow.push(itemName(e.item));
      // A share of 1 loses everything: say so over your head (thrown off, Devlin PR #36; a roof fall, issue #85).
      const all = (e.cause === 'thrownOff' ? config.values.ai.thrownOffLootShare : fallShare) >= 1;
      show(`${e.cause === 'fell' ? 'You fell' : 'A guard threw you off'}: lost ${all ? 'all your loot: ' : ''}${lostOnThrow.join(', ')}`, 'bad', 3000);
      lostValue = (spilled && performance.now() - spilled.at < 100 ? lostValue : 0) + e.value;
      spilled = { title: all ? 'ALL LOOT LOST' : 'LOST LOOT', detail: `-${lostOnThrow.length} item${lostOnThrow.length === 1 ? '' : 's'} ($${lostValue})`, at: performance.now() };
    }
  };

  const cam = { x: sim.state.world.horses[0]!.x, y: sim.state.world.horses[0]!.y };
  let zoneSec = 0, bestZoneSec = 0;
  const routeText = map.routes.map((r) => `${r.id} ${r.length.toFixed(0)} tiles`).join(', ');
  const variantText = Object.entries(config.variants).map(([g, id]) => `${g}:${id}`).join(' ');
  const TERRAIN_NAMES = { [Terrain.Open]: 'open', [Terrain.Slow]: 'slow', [Terrain.Blocked]: 'blocked', [Terrain.Water]: 'water', [Terrain.Deep]: 'deep' };
  const controls = replay ? `replay  ·  ${opts.replayControls}  ·  Q/Z zoom  ·  V view  ·  O map  ·  M minimap  ·  B zones  ·  \` debug` : [
    horseCfg.steering === 'screen' ? 'arrows steer, W/S throttle' : 'A/D steer, W/S throttle',
    ...(horseCfg.boost.enabled ? ['Shift boost'] : []), crouchMode === 'hold' ? 'C hold to crouch aboard' : 'C crouch aboard',
    'E commit', 'E hold to search', ...(roofCfg.enabled ? ['E climb at ladders and hatches', 'Space jump on roofs'] : []), ...(config.values.verbs.throw.perRun > 0 ? ['Click: throw a rock where you point'] : []), 'X drop', 'I inventory', 'Tab switch train', 'Space jump', 'F whistle', ...(config.values.cashOut.enabled ? ['F cash out (thrown off)'] : []), ...(config.values.bank.atCamp ? ['C hold on horse: make camp'] : []), 'Esc cancel', ...(config.values.playtest.quickRetry ? ['R quick retry'] : []),
    ...(config.values.playtest.debugHeatStep > 0 ? ['H heat, Shift+H alarm (debug)'] : []),
    ...(config.values.playtest.endDayKey ? ['K end day (debug, off a run)'] : []),
    'Q/Z zoom', 'V view', 'O map', 'M minimap', 'B zones', '` debug', 'N note', 'L logs', 'U mute', 'G graphics', 'J frame cap',
  ].join('  ·  ');

  /** What holding E on this loot will do. */
  const lootPrompt = (item: string, hidden: boolean): string => {
    if (hidden) return 'Hold E: search the stash';
    const def = items[item]!;
    const why = carryRefusal(config, sim.state.run?.players[sim.state.players[0]!.id]?.carried ?? [], item);
    return `Hold E: take ${def.name} ($${def.value}, weight ${def.weight})${why ? ` - ${why}, X drops your last item` : ''}`;
  };

  return {
    app,
    releaseKeys: () => keyboard.release(),
    // A replay still drains the keyboard so pressed game keys do not pile up.
    poll: () => {
      const snap = keyboard.poll();
      if (replay) return [];
      const out = [...queued, ...mapper.commands(snap, ctx)];
      queued = [];
      return out;
    },
    notify: (text, kind, ms) => show(text, kind, ms),
    describeDeath(events) {
      let hit: Extract<SimEvent, { type: 'DamageDealt' }> | null = lastHit;
      for (const e of events) if (e.type === 'DamageDealt') hit = e;
      return { cause: hit ? deathCause(hit, hit.cause === 'collision' && hit.against === 'obstacle' ? obstacleHit() : undefined) : 'died on the line', place: describePlace() };
    },
    describePlace: () => describePlace(),
    busy: () => timelapse !== null && performance.now() - timelapse.at < timelapseMs,
    reset() {
      interp.push(sim.state, sim.cars(), roofCfg.climbTicks);
      interp.push(sim.state, sim.cars(), roofCfg.climbTicks);
      noticeUntil = 0; zoneSec = 0; heatNotices = []; alarmAt = -Infinity; lastTick = null;
      stretches.reset();
      townLimits.reset();
    },
    afterTick(events) {
      interp.push(sim.state, sim.cars(), roofCfg.climbTicks);
      for (const e of events) {
        if (e.type === 'DamageDealt') lastHit = e;
        noticeFor(e);
        const done = summaryTracker.event(e);
        if (done && summary) {
          const to = placeOf();
          const view = runFrom || to ? { ...done, where: runFrom && to && runFrom !== to ? `${runFrom} to ${to}` : (runFrom ?? to)! } : done;
          if (summaryDelayMs > 0) pendingSummary = { view, at: performance.now() + summaryDelayMs };
          else summary.show(view);
        }
      }
    },
    render(alpha, host) {
      const now = performance.now();
      if (pendingSummary && now >= pendingSummary.at) { summary?.show(pendingSummary.view); pendingSummary = null; }
      const dt = app.ticker.deltaMS / 1000;
      if (skipFrameTime) skipFrameTime = false;
      else {
        frameTimes.add(app.ticker.elapsedMS);
        const r = autoRes?.frame(app.ticker.elapsedMS);
        if (r != null) setResolution(r);
      }
      const s = sim.state;
      const horseState = s.world.horses[0]!;
      const player = s.players[0]!;
      const phase = runPhase(s);
      const run = s.run?.players[player.id];
      const physical = horseState.mode === 'physical';
      // Riding: the player is on the horse in the world. Aboard, the horse can still be in the world without them (run off, or whistled).
      const riding = player.placement.frame === 'world';
      const riderless = physical && !riding;
      // The boarding readout is against the committed train, or the nearest one while idle.
      const readTrain = s.run?.trainId ?? [...s.world.trains].sort((a, c) => distanceToTrain(s, sim.map, config, a.id, horseState.x, horseState.y) - distanceToTrain(s, sim.map, config, c.id, horseState.x, horseState.y))[0]?.id ?? null;
      // A shut train (a cash-out, or thrown off) cannot be boarded at its doors; with platform or
      // ladder boarding on (issue #60) it still can at those, so the readout stays.
      const readShut = !!readTrain && doorsClosed(s, s.world.trains.find((t) => t.id === readTrain)!);
      const outsideBoarding = b.targets.platforms !== 'none' || (b.targets.sideLadders && config.values.outside.roof.enabled);
      const check = physical && riding && readTrain && (!readShut || outsideBoarding) ? boardingCheck(s, sim.map, config, readTrain, horseState) : null;
      const extracting = phase === 'extracting';
      const call = s.run?.horse ?? null;
      const mount = extracting ? mountCheck(s, sim.map, config, player) : null;
      // The mount meter shows over you while the horse is alongside; it sweeps once you are at a door with the horse in reach.
      const meter: MeterView | null = phase === 'approach' && run && (!readShut || outsideBoarding)
        ? { position: meterPosition(run.meter.phase), ...meterZones(run.meter, targetZoneWidths(config, check?.target ?? null)), sweeping: check !== null && check.state !== 'too far', matched: check?.state === 'eligible' }
        : extracting && run && call?.state === 'alongside'
          ? { position: meterPosition(run.meter.phase), ...meterZones(run.meter, ex.meter.zoneWidths), sweeping: mount?.state === 'eligible', matched: false }
          : null;
      if (check?.state === 'eligible') { zoneSec += dt; bestZoneSec = Math.max(bestZoneSec, zoneSec); } else zoneSec = 0;

      const cars = interp.cars(alpha);
      const horse = physical ? interp.horse(alpha) : null;
      const ridden = riding ? horse : null;
      const placement = interp.placement(alpha);
      const frame = parseCarFrame(placement.frame);
      // Up on a roof, or on a ladder (drawn at the ladder, part way up).
      const onRoofNow = player.placement.layer === 'roof';
      const climbing = frame ? climbPose(s, config, player) : null;
      const aboardCar = frame ? cars.find((c) => c.trainId === frame.trainId && c.index === (climbing?.car ?? frame.car)) ?? null : null;
      const aboardAt = aboardCar ? climbing ? carToWorld(aboardCar, climbing.x, climbing.y) : carToWorld(aboardCar, placement.x, placement.y) : null;
      // In the air on a roof jump, an arc `outside.roof.jump.liftTiles` high at the top (Devlin, PR #36).
      const airT = run?.air ? 1 - run.air.ticks / Math.max(1, roofCfg.jump.airTicks) : null;
      const lift = airT !== null ? 4 * roofCfg.jump.liftTiles * airT * (1 - airT) : 0;
      const playerZ = (climbing ? climbing.progress * CAR_HEIGHT : onRoofNow ? CAR_HEIGHT : 0) + lift;
      // The nearest point on the run's train to the horse, while approaching it.
      let gap: { car: (typeof cars)[number]; x: number; y: number; distance: number } | null = null;
      if (ridden && s.run && phase === 'approach' && distanceCueMode !== 'off') {
        for (const car of cars) {
          if (car.trainId !== s.run.trainId) continue;
          const p = nearestOnCar(car, ridden.x, ridden.y);
          if (!gap || p.distance < gap.distance) gap = { car, ...p };
        }
      }
      // A run (committed, boarding or aboard) locks the zoom; idle gives the riding zoom back.
      const hitAge = (now - hitAt) / 1000 < hitFlashSec ? (now - hitAt) / 1000 : null;
      const landingAge = landing ? (now - landing.at) / 1000 : Infinity;
      const aboardPhase = phase === 'aboard' || extracting;
      const stumbling = aboardPhase && !riding && !!run && run.stumbleTicks > 0;
      const perfectAge = landing?.result === 'perfect' && aboardPhase ? landingAge : null;
      // The train Tab would switch to, while the run can still switch; while idle, the train the
      // commit prompt asks about. Both get the pale blue outline.
      const target = phase === 'idle' ? commitTarget(s, sim.map, config, horseState) : null;
      const candidate = phase === 'approach' || phase === 'boarding' ? switchTarget(s, sim.map, config, horseState) : target;
      const switchAge = (now - switchedAt) / 1000;
      const focus: TrainFocus = { committed: s.run?.trainId ?? null, candidate, switchAge: switchAge < SWITCH_FLASH_SEC ? switchAge : null };
      if ((phase !== 'idle') !== zoomLocked) {
        zoomLocked = phase !== 'idle';
        autoZoomTo = null;
        if (zoomLocked) { ridingZoom = zoom; zoom = runZoom(mode); } else zoom = ridingZoom;
      }

      // Stretches: the land's sightlines limit how far the iso view zooms out (hud.stretchZoom), and
      // `auto` also moves the zoom there off the train when you ride into a new stretch.
      const focusX = ridden?.x ?? aboardAt?.x ?? cam.x;
      const place = stretches.update(focusX, now / 1000, dt);
      const townBanner = townLimits.update(focusX, now / 1000);
      if (mode === 'iso' && hudCfg.stretchZoom !== 'off' && place.zoomFloor > 0) {
        if (hudCfg.stretchZoom === 'auto' && !zoomLocked && place.entered) autoZoomTo = hudCfg.stretchZoomOut[place.current!.profile] ?? null;
        // Ease to it over stretchZoomEaseSec rather than jumping (Devlin, PR #69: the auto change felt jumpy).
        if (autoZoomTo !== null && !zoomLocked) {
          const ease = hudCfg.stretchZoomEaseSec;
          zoom = ease > 0 ? zoom + (autoZoomTo - zoom) * (1 - Math.exp(-(3 / ease) * dt)) : autoZoomTo;
          if (Math.abs(zoom - autoZoomTo) < 1e-3) { zoom = autoZoomTo; autoZoomTo = null; }
        }
        if (zoom < place.zoomFloor) zoom = place.zoomFloor;
      }

      // Camera: lead the horse along its velocity. Aboard, follow the player, leading by the
      // train's velocity just enough that the ease does not trail behind the moving car.
      const camTarget = ridden ? lookAheadTarget(ridden.x, ridden.y, ridden.hx, ridden.hy, horseState.speed)
        : aboardAt && aboardCar ? (() => {
          const tr = s.world.trains.find((t) => t.id === aboardCar.trainId);
          const v = (tr ? trainSpeedNow(sim.map, config, tr) : 0) / FOLLOW_RATE;
          return { x: aboardAt.x + aboardCar.ux * v, y: aboardAt.y + aboardCar.uy * v };
        })() : null;
      if (camTarget) follow(cam, camTarget, dt, Math.hypot(camTarget.x - cam.x, camTarget.y - cam.y) > SNAP_TILES);
      const W = app.screen.width, H = app.screen.height;
      // camera.scoutZoomOnlyStill: starting to ride eases the view in to ridingMinZoom, and it stays
      // there when you stop; zoom out again by hand while stopped to scout (Devlin, PR #83).
      const camCfg = config.values.camera;
      ridingFloor = camCfg.scoutZoomOnlyStill && !zoomLocked && riding && horseState.speed > camCfg.stillTilesPerSec ? camCfg.ridingMinZoom : 0;
      if (zoom < ridingFloor) zoom = ridingFloor;
      const viewZoom = zoom;
      shownZoom *= (viewZoom / shownZoom) ** (1 - Math.exp(-ZOOM_RATE * dt));
      if (Math.abs(shownZoom / viewZoom - 1) < 1e-3) shownZoom = viewZoom;
      const camera: Camera = { x: cam.x, y: cam.y, zoom: shownZoom, width: W, height: H };

      const iso = mode === 'iso';
      const inMud = physical && terrainAt(sim.map, horseState.x, horseState.y) === Terrain.Slow;
      isoWorld.root.visible = iso;
      topdown.visible = !iso;
      if (!iso && !topdownDrawn) {
        if (overlayGround) topdownOverlay.addChild(overlayGround.layer);
        topdownOverlay.addChild(drawMapOverlay(map, scenery, !overlayGround));
        topdownDrawn = true;
      }
      let project: (x: number, y: number, z: number) => { x: number; y: number };

      // The ground under the screen's corners, for culling scenery and the minimap's view box.
      const corners = ([[0, 0], [W, 0], [W, H], [0, H]] as const).map(([sx, sy]) => iso ? screenToWorld(sx, sy, camera)
        : { x: (sx - W / 2) / (TOPDOWN_PX * shownZoom) + cam.x, y: (sy - H / 2) / (TOPDOWN_PX * shownZoom) + cam.y });
      if (!iso && overlayGround && topdownOverlay.visible) {
        const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y);
        overlayGround.cull({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
      }
      // Loot lying in the committed train, what is in reach of E and what is being searched.
      const lootLeft = s.run ? s.run.loot.filter((l) => !l.taken) : [];
      const reachLoot = aboardPhase && !riding ? nearestLoot(s, player, search.reachTiles) : null;
      const searching = run?.search ?? null;
      const searchTicks = searching ? searchTicksForLoot(config, s.run?.loot.find((l) => l.id === searching.loot)) : 0;
      // The run's guards: in iso only those in the open car you are in show (the other cars have roofs).
      const runTrain = s.run ? s.world.trains.find((t) => t.id === s.run!.trainId) ?? null : null;
      const guardPoses = runTrain ? interp.guards(alpha) : [];
      const searchingIds = new Set((s.run?.guards ?? []).filter((g) => isSearching(g, config)).map((g) => g.id));
      const guardViews = runTrain ? guardsInWorld(guardPoses, cars, runTrain.id, (id) => now - (heardAt.get(id) ?? -Infinity) < HEARD_MS, (id) => searchingIds.has(id), rememberBadgeOn) : [];
      const crouched = s.run?.players[player.id]?.crouched ?? false;
      const showCones = (showDebug || conesMode !== 'off') && runTrain !== null;
      const faintCones = !showDebug && conesMode === 'faint';
      // The footstep ring aboard: how far a guard can hear you, while there are guards to hear.
      let noise: { x: number; y: number; r: number; running: boolean; roof: boolean } | null = null;
      if (noiseRingOn && runTrain && frame && aboardAt && run && !climbing && s.run!.guards.length > 0 && (phase === 'aboard' || phase === 'extracting')) {
        const grid = trainGrid(config, runTrain.cars);
        const r = noiseRadius(config, grid, player, toTrain(grid, frame.car, player.placement.x), crouched, burstNoiseTiles(s, config, run), run.stumbleTicks > 0, run.thudTicks > 0, run.air !== null);
        const walkR = onRoofNow ? roofCfg.noise.walkRadiusTiles : config.values.ai.noise.walkRadiusTiles;
        if (r > 0) noise = { x: aboardAt.x, y: aboardAt.y, r, running: r > walkR * 1.01, roof: onRoofNow };
      }
      // Running on a roof: where a jump now would come down (shown with ?jumpCue=on).
      const jl = jumpCueOn && onRoofNow && frame && run ? jumpLanding(s, config, player, frame.car) : null;
      const jlCar = jl ? cars.find((c) => c.trainId === frame!.trainId && c.index === jl.car) : undefined;
      const jumpCue = jl && jlCar ? { ...carToWorld(jlCar, jl.x, jl.y), z: jl.kind === 'roof' ? CAR_HEIGHT : 0, kind: jl.kind } : null;
      // Trains a cash-out shut: their doors are drawn closed, and a notice says when they reopen.
      const closedTrains = new Set(s.world.trains.filter((t) => doorsClosed(s, t)).map((t) => t.id));
      for (const id of lastClosed) if (!closedTrains.has(id)) show(`${trainName(id) ?? 'The train you robbed'} has opened its doors again`, 'info', 3500);
      lastClosed = closedTrains;
      const inOpenCar = (car: number) => aboardCar !== null && runTrain !== null && !onRoofNow && !climbing && aboardCar.trainId === runTrain.id && aboardCar.index === car;
      const runGrid = runTrain ? trainGrid(config, runTrain.cars) : null;
      const platformIds = runGrid ? platformGuardIds(runGrid, guardPoses) : new Set<number>();
      const platformViewer = riding && horse ? horse : aboardAt;
      const nearbyPlatformIds = nearbyPlatformGuardIds(platformIds, guardViews, platformViewer, b.doorPeek.rangeTiles);
      const outsideIds = new Set(runGrid ? guardPoses.filter((g) => {
        const space = spaceAt(runGrid, toTrain(runGrid, g.car, g.x), g.y);
        return g.roof || g.climb !== null || (space !== Space.Inside && (!platformIds.has(g.id) || nearbyPlatformIds.has(g.id)));
      }).map((g) => g.id) : []);
      // Guards in another car you can see through the open doorways (within sight range, nothing in
      // between): drawn through its roof, with their cones, so you see them coming (Devlin, 2026-10-21).
      const seenIds = new Set<number>(), coneOnlyIds = new Set<number>();
      const peekCfg = config.values.hud.peekNextCar;
      const peeks: { trainId: string; index: number; along0: number; along1: number }[] = [];
      if (runGrid && frame && runTrain && frame.trainId === runTrain.id && (onRoofNow || climbing)) {
        // Up on a roof (or a ladder) you peek at the guards in the car under you: drawn through its
        // roof, so you can tell who might hear you (shown with ?roofPeek=on).
        if (roofPeekOn) for (const g of guardPoses) if (!outsideIds.has(g.id) && !platformIds.has(g.id) && g.car === (climbing?.car ?? frame.car)) seenIds.add(g.id);
      } else if (runGrid && runTrain && riding && horse && phase === 'approach' && b.doorPeek.enabled) {
        // Riding beside the train: the guards in a cone through a door near you (issue #60), so you
        // can time the jump. Shut doors show nothing.
        const peek = b.doorPeek, shutNow = doorsClosed(s, runTrain);
        const inside = guardPoses.filter((g) => !outsideIds.has(g.id) && !platformIds.has(g.id)).map((g) => ({ id: g.id, lx: toTrain(runGrid, g.car, g.x), y: g.y }));
        if (inside.length > 0) {
          const near: CarOpening[] = [];
          for (const o of sideDoorOpenings(config, runTrain.cars)) {
            if (shutNow) continue;
            const car = cars.find((c) => c.trainId === runTrain.id && c.index === o.car);
            if (!car) continue;
            const at = carToWorld(car, o.x, o.y);
            const d = Math.hypot(at.x - horse.x, at.y - horse.y);
            if (d > peek.rangeTiles) continue;
            if (o.side === sideOf(car, horse.x, horse.y)) {
              for (const id of guardsInCone(runGrid, o, o.facing, peek.coneCos, peek.sightTiles, inside)) seenIds.add(id);
              if (peek.nearOpeningTiles > 0) near.push(o);
            }
          }
          for (const id of guardsNearOpenings(near, peek.nearOpeningTiles, inside)) seenIds.add(id);
          const caboose = cars.find((c) => c.trainId === runTrain.id && c.index === runTrain.cars.length - 1);
          if (!shutNow && caboose) {
            for (const id of cabooseRearPeek(config, runTrain.cars, config.values.trains[runTrain.type]?.caboose, caboose, horse, inside)) seenIds.add(id);
          }
        }
      } else if (runGrid && frame && runTrain && frame.trainId === runTrain.id) {
        const plx = toTrain(runGrid, frame.car, placement.x), ply = placement.y;
        // Peeking into the next car through the end doors (Devlin, PR #68): its near part, out to
        // hud.peekNextCar.rangeTiles from you, is drawn open and the guards in it show. The roof is
        // trimmed smoothly at the edge as you walk (not whole slices at a time).
        const peekSpans: { car: number; lx0: number; lx1: number }[] = [];
        const mySpace = spaceAt(runGrid, plx, ply);
        // Inside a car, or out on an end platform or the coupling, facing the end doors.
        if (peekCfg.enabled && peekCfg.rangeTiles > 0 && !climbing && (mySpace === Space.Inside || mySpace === Space.Platform || mySpace === Space.Coupling)) {
          const R = peekCfg.rangeTiles, n = runTrain.cars.length;
          for (const k of [frame.car - 1, frame.car + 1]) {
            if (k < 0 || k >= n) continue;
            const k0 = toTrain(runGrid, k, 0), k1 = toTrain(runGrid, k, runGrid.carCols[k]!);
            const front = k < frame.car, near = front ? k1 : k0;
            if (Math.abs(plx - near) >= R) continue;
            // A clear line from you to the middle of its facing end, through both end doors.
            const rows = runGrid.carRows[k] ?? 0;
            if (!lineOfSight(runGrid, plx, ply, front ? near - 0.5 : near + 0.5, rows / 2)) continue;
            const lx0 = front ? Math.max(k0, plx - R) : k0, lx1 = front ? k1 : Math.min(k1, plx + R);
            peekSpans.push({ car: k, lx0, lx1 });
            const half = (k1 - k0) / 2;
            // Along the car from its centre toward the front (car-frame x 0 is the front end).
            peeks.push({ trainId: runTrain.id, index: k, along0: half - (lx1 - k0), along1: half - (lx0 - k0) });
          }
        }
        for (const g of guardPoses) {
          if (inOpenCar(g.car) || outsideIds.has(g.id) || platformIds.has(g.id)) continue;
          const glx = toTrain(runGrid, g.car, g.x);
          if (peekSpans.some((p) => p.car === g.car && glx >= p.lx0 && glx <= p.lx1)) { seenIds.add(g.id); continue; }
          // As far as it could see you (hud.peekNextCar.matchGuardSight), so it can't spot you unseen.
          const range = config.values.ai.sight.rangeTiles + (peekCfg.matchGuardSight ? guardTuning(config, s.run?.heat ?? 0, g.remembers === true).sightBonusTiles : 0);
          const d = Math.hypot(glx - plx, g.y - ply);
          if (d <= range && lineOfSight(runGrid, plx, ply, glx, g.y)) seenIds.add(g.id);
          // Its cone alone, through the walls and roof, while it is within coneMarginTiles of reaching
          // you: you see it coming before it can see you (Devlin, PR #68).
          else if (peekCfg.coneMarginTiles > 0 && d <= config.values.ai.sight.rangeTiles + guardTuning(config, s.run?.heat ?? 0, g.remembers === true).sightBonusTiles + peekCfg.coneMarginTiles) coneOnlyIds.add(g.id);
        }
      }
      // Roof hatches on the run's train, and where the last rock landed, in world space.
      const openCar = aboardCar && !onRoofNow && climbing == null ? aboardCar.index : -1;
      const hatches = runTrain && s.run ? (s.run.hatchCars ?? []).flatMap((k) => {
        const pose = cars.find((c) => c.trainId === runTrain.id && c.index === k), spot = hatchSpot(config, runTrain.cars, k);
        if (!pose || !spot) return [];
        const at = carToWorld(pose, spot.x, spot.y);
        return [{ x: at.x, y: at.y, ux: pose.ux, uy: pose.uy, open: k === openCar }];
      }) : [];
      const rockPose = thrownAt && runTrain ? cars.find((c) => c.trainId === runTrain.id && c.index === thrownAt!.car) : undefined;
      const rock = thrownAt && rockPose ? { ...carToWorld(rockPose, thrownAt.x, thrownAt.y), age: (now - thrownAt.at) / 1000 } : null;
      // Aiming a rock: inside a car with rocks left, the point under the mouse, and where a rock thrown
      // there would land (capped at its range, short of walls). A click throws it.
      let aim: { x: number; y: number; atMouse: boolean } | null = null;
      const throwCfg = config.values.verbs.throw;
      const myCar = frame && runTrain && frame.trainId === runTrain.id ? cars.find((c) => c.trainId === runTrain.id && c.index === frame.car) : undefined;
      if (mouse && myCar && run && (phase === 'aboard' || phase === 'extracting') && !onRoofNow && !climbing && !run.air && throwCfg.perRun > 0 && rocksLeft(config, run.throwsUsed ?? 0) > 0) {
        const m = mouse as { x: number; y: number };
        const ground = iso ? screenToWorld(m.x, m.y, camera) : { x: (m.x - W / 2) / (TOPDOWN_PX * shownZoom) + cam.x, y: (m.y - H / 2) / (TOPDOWN_PX * shownZoom) + cam.y };
        const target = worldToCar(myCar, ground.x, ground.y);
        const land = aimLanding(config, runTrain!.cars, frame!.car, placement.x, placement.y, target.x, target.y);
        if (land) {
          const g = trainGrid(config, runTrain!.cars), at = fromTrain(g, land.lx);
          const pose = cars.find((c) => c.trainId === runTrain!.id && c.index === at.car);
          if (pose) aim = { ...carToWorld(pose, at.x, land.y), atMouse: Math.hypot(target.x - placement.x, target.y - placement.y) <= throwCfg.rangeTiles + 1e-6 };
          if (clicked) queued.push({ type: 'throw', x: Math.round(target.x * 100) / 100, y: Math.round(target.y * 100) / 100 });
        }
      }
      clicked = false;
      // Lawmen on the platform of each town with a train in it, until each steps on (PR #92).
      const lawmenWaiting = new Map<string, number>();
      for (const t of s.world.trains) {
        const w = lawmenWaitingFor(sim.map, config, t, s.run?.heat ?? 0, t.id === s.run?.trainId ? s.run.law ?? null : null);
        if (w) lawmenWaiting.set(w.town, Math.max(lawmenWaiting.get(w.town) ?? 0, w.waiting));
      }
      if (iso) {
        // Aboard, the world view stays: the player's car is drawn open and they walk inside it.
        isoWorld.update({
          closedTrains,
          loot: aboardCar ? lootLeft.filter((l) => l.car === aboardCar.index) : [], searching: searching?.loot ?? null, inReach: reachLoot?.id ?? null,
          cars, horse, riderless, stunned: horseState.stunTicks > 0, hitAge, stumbling, crouched, perfectAge, check, trainId: readTrain, rangeTiles: b.rangeTiles, timeSec: now / 1000, frameMs: app.ticker.elapsedMS,
          aboard: aboardCar && aboardAt ? { trainId: aboardCar.trainId, index: aboardCar.index, ...aboardAt, roof: onRoofNow, climb: climbing?.progress ?? null, sideClimb: !!run?.climb?.side, lift } : null, focus,
          slipping: !!run?.slip, jumpCue,
          horseSpeed: horseState.speed, inMud,
          guards: guardViews.filter((v) => (inOpenCar(v.car) && !platformIds.has(v.id)) || outsideIds.has(v.id)),
          cones: showCones ? sightCones(config, runTrain!.cars, guardPoses.filter((g) => (inOpenCar(g.car) && !platformIds.has(g.id)) || outsideIds.has(g.id)), cars, runTrain!.id, faintCones, s.run?.heat ?? 0) : null, noise, hatches, rock, aim,
          throughGuards: guardViews.filter((v) => seenIds.has(v.id)),
          platformLawmen: platformLawmen(map, lawmenWaiting),
          peeks,
          throughCones: showCones && seenIds.size + coneOnlyIds.size > 0 ? sightCones(config, runTrain!.cars, guardPoses.filter((g) => seenIds.has(g.id) || coneOnlyIds.has(g.id)), cars, runTrain!.id, faintCones, s.run?.heat ?? 0) : null,
          boosting: horseState.boostTicks > 0,
          gap: gap && distanceCueMode === 'world' ? { trainId: gap.car.trainId, index: gap.car.index, x: gap.x, y: gap.y, distance: gap.distance } : null,
          view: {
            x0: Math.min(...corners.map((p) => p.x)), y0: Math.min(...corners.map((p) => p.y)),
            x1: Math.max(...corners.map((p) => p.x)), y1: Math.max(...corners.map((p) => p.y)),
          },
          // While the zoom eases (committing and the run ending change it), the scene culls for
          // where it is going, once, rather than on most frames of the ease.
          zooming: shownZoom !== viewZoom,
          zoom: shownZoom,
          cullView: shownZoom > viewZoom ? (() => {
            const far = ([[0, 0], [W, 0], [W, H], [0, H]] as const).map(([sx, sy]) => screenToWorld(sx, sy, { ...camera, zoom: viewZoom }));
            return { x0: Math.min(...far.map((p) => p.x)), y0: Math.min(...far.map((p) => p.y)), x1: Math.max(...far.map((p) => p.x)), y1: Math.max(...far.map((p) => p.y)) };
          })() : undefined,
        });
        isoWorld.root.scale.set(shownZoom);
        isoWorld.root.pivot.set(isoX(cam.x, cam.y), isoY(cam.x, cam.y));
        isoWorld.root.position.set(W / 2, H / 2);
        const aa = GRAPHICS_PRESETS[graphics].antialias;
        groundPass.update(groundRes, aa, W, H);
        landPass.update(groundRes, aa, W, H);
        const cap = capFps && shownZoom <= FAR_FPS_ZOOM + 1e-3 ? capFps : 0;
        // Auto judges frames against the display's period, which the cap changes: start afresh.
        if ((cap > 0) !== capped) { capped = cap > 0; autoRes?.reset(); }
        // A little over the cap: Pixi skips a frame whose whole milliseconds fall short of 1000/maxFPS, so
        // exactly 30 on a 60 Hz screen (33 ms < 33.3 ms) gave 20 fps.
        app.ticker.maxFPS = cap ? cap * 1.06 : 0;
        project = (x, y, z) => worldToScreen(x, y, z, camera);
      } else {
        // Top-down keeps the world's orientation; aboard, it follows the player's place on the car.
        topdownView.update(cars, {
          horse, check, rangeTiles: b.rangeTiles, aboard: aboardAt, loot: lootLeft, trainId: s.run?.trainId ?? null,
          horseFlash: hitAge !== null && flashOn(hitAge) ? HIT_COLOUR : horseState.stunTicks > 0 && flashOn(now / 1000) ? 0xffffff : null,
          playerFlash: run?.slip && flashOn(now / 1000) ? HIT_COLOUR : stumbling && flashOn(now / 1000) ? GOOD_COLOUR : null, crouched, focus, onRoof: onRoofNow || (climbing?.progress ?? 0) > 0.5,
          guards: guardViews, cones: showCones ? sightCones(config, runTrain!.cars, guardPoses, cars, runTrain!.id, faintCones, s.run?.heat ?? 0) : null, noise, closedTrains,
        });
        topdown.scale.set(TOPDOWN_PX * shownZoom);
        topdown.pivot.set(cam.x, cam.y);
        topdown.position.set(W / 2, H / 2);
        project = (x, y) => ({ x: (x - cam.x) * TOPDOWN_PX * shownZoom + W / 2, y: (y - cam.y) * TOPDOWN_PX * shownZoom + H / 2 });
      }

      // Trains about to come into view: every car's two ends on screen, against the screen's edges.
      let approachCues: ApproachCue[] = [];
      if (approachCfg.sound || approachCfg.edgeGlow.enabled) {
        const byTrain = new Map<string, ApproachTrain>();
        for (const c of cars) {
          let t = byTrain.get(c.trainId);
          if (!t) { t = { id: c.trainId, points: [] }; byTrain.set(c.trainId, t); }
          const z = iso ? 1 + isoWorld.groundZ(c.x, c.y) : 0;
          (t.points as { x: number; y: number }[]).push(
            project(c.x + c.ux * c.halfLength, c.y + c.uy * c.halfLength, z),
            project(c.x - c.ux * c.halfLength, c.y - c.uy * c.halfLength, z));
        }
        // A tile's size on screen at the view's centre, the mean of its two sides (iso squashes one).
        const o = project(cam.x, cam.y, 0), px = project(cam.x + 1, cam.y, 0), py = project(cam.x, cam.y + 1, 0);
        const pxPerTile = (Math.hypot(px.x - o.x, px.y - o.y) + Math.hypot(py.x - o.x, py.y - o.y)) / 2;
        const f = approach.update([...byTrain.values()], W, H, pxPerTile, now / 1000);
        approachCues = f.cues;
        audio.rumble(f.rumble.level * audioCfg.volume, f.rumble.pan);
        for (const w of f.whistles) audio.play('trainWhistle', approachCfg.volume * approachCfg.whistleVolume * audioCfg.volume, w.pan);
      }
      // Screen-space cues: meter and speed above the horse, arrows to trains off screen.
      const trains: TrainPointer[] = [];
      if (ridden) {
        for (const t of s.world.trains) {
          let best = cars.find((c) => c.trainId === t.id), bestD = Infinity;
          for (const c of cars) {
            if (c.trainId !== t.id) continue;
            const d = Math.hypot(c.x - ridden.x, c.y - ridden.y);
            if (d < bestD) { bestD = d; best = c; }
          }
          if (!best) continue;
          const p = project(best.x, best.y, 1);
          const shutText = doorsShutText(t) ?? (t.lastTrain ? 'LAST TRAIN' : null);
          const shutAt = shutText ? project(best.x, best.y, iso ? 4.2 + isoWorld.groundZ(best.x, best.y) : 0) : null;
          trains.push({ ...(shutText && shutAt ? { shut: { text: shutText, x: shutAt.x, y: shutAt.y - (iso ? 0 : 24) } } : {}), id: t.id, name: trainName(t.id), ...(sim.map.network && showNames ? { service: t.route ?? config.values.trains[t.type]?.route } : {}), sx: p.x, sy: p.y, distanceTiles: distanceToTrain(s, sim.map, config, t.id, horseState.x, horseState.y), committed: s.run?.trainId === t.id, candidate: candidate === t.id });
        }
      }
      // The next town ahead of the rider along the line: the first whose clearing is not yet behind
      // them (never the start town, which is behind everyone).
      let town: TownPointer | null = null;
      const riderAlong = ridden && lineRoute && towns.length ? alongLine(ridden.x, ridden.y) : null;
      if (ridden && edgeArrows !== 'trains') {
        const at = riderAlong ?? 0;
        const t = towns.find((q) => q.end !== 'start' && q.d + q.radiusTiles > at);
        if (t) {
          const p = project(t.x, t.y, iso ? isoWorld.groundZ(t.x, t.y) : 0);
          town = { name: t.name.toUpperCase(), sx: p.x, sy: p.y, distanceTiles: Math.hypot(t.x - ridden.x, t.y - ridden.y) };
        }
      }
      // The line cue, on the far side of the run's train in iso.
      let distanceCue: DistanceCue | null = null;
      if (ridden && gap && distanceCueMode === 'line' && gap.distance <= DISTANCE_CUE_TILES && iso && depthOf(ridden.x, ridden.y) < depthOf(gap.car.x, gap.car.y)) {
        distanceCue = { from: project(ridden.x, ridden.y, 0), to: project(gap.x, gap.y, 0), distanceTiles: gap.distance };
      }
      // Grace (G18): the clock is at zero but you are at a door with the horse alongside, so expiry waits.
      const graceMax = config.values.countdown.graceTicks;
      const inGrace = !!s.run && s.run.clockRunning && s.run.countdownSec <= 0 && s.run.graceTicks > 0;
      const graceSec = config.values.countdown.graceTicks / tickRateHz;
      const overtimeText = inGrace ? `OUT OF TIME: jump now! ${(Math.max(0, graceMax - s.run!.graceTicks) / tickRateHz).toFixed(1)} s` : null;
      // Making camp: the camp builds up beside the horse while C is held, and stays while you are camped.
      const campHold = config.values.bank.campHoldTicks;
      const campAt = player.campedAt ?? (player.campHoldTicks > 0 && ridden ? { x: ridden.x, y: ridden.y } : null);
      let campDraw: { x: number; y: number; progress: number; scale: number; t: number } | null = null;
      if (campAt) {
        const z = iso ? isoWorld.groundZ(campAt.x, campAt.y) : 0;
        const a = project(campAt.x, campAt.y, z), b = project(campAt.x + 1, campAt.y, z);
        const scale = Math.max(6, Math.hypot(b.x - a.x, b.y - a.y));
        campDraw = { x: a.x + 2.2 * scale, y: a.y, progress: player.campedAt ? 1 : player.campHoldTicks / Math.max(1, campHold), scale, t: now / 1000 };
      }
      // Stretch signs near the rider: the name over the board.
      const signs: { text: string; sx: number; sy: number; colour?: number }[] = iso && hudCfg.stretchSigns ? stretchList.filter((st) => Math.hypot(st.sign.x - focusX, st.sign.y - (ridden?.y ?? aboardAt?.y ?? cam.y)) < SIGN_LABEL_TILES)
        .map((st) => { const p = project(st.sign.x, st.sign.y, SIGN_TOP_Z + 0.6 + isoWorld.groundZ(st.sign.x, st.sign.y)); return { text: st.name, sx: p.x, sy: p.y }; }) : [];
      if (iso) {
        for (const sg of limitSigns) {
          if (Math.hypot(sg.x - focusX, sg.y - (ridden?.y ?? aboardAt?.y ?? cam.y)) >= SIGN_LABEL_TILES) continue;
          const p = project(sg.x, sg.y, SIGN_TOP_Z + 0.9 + isoWorld.groundZ(sg.x, sg.y));
          signs.push({ text: `${sg.name.toUpperCase()}\nTOWN LIMITS`, sx: p.x, sy: p.y, colour: TOWN_LIMITS_LABEL });
        }
      }
      overlay.update({
        camp: campDraw,
        width: W, height: H, signs,
        // The meter's anchor: the horse while riding, you aboard for the mount meter.
        horse: ridden ? project(ridden.x, ridden.y, iso ? 2.2 + isoWorld.groundZ(ridden.x, ridden.y) : 0)
          : meter && aboardAt ? project(aboardAt.x, aboardAt.y, iso ? 2.4 + playerZ : 0) : null,
        meter, check, toleranceTilesPerSec: b.speedToleranceTilesPerSec, showSpeed: phase === 'approach', trains, distanceCue,
        approach: approachCues, timeSec: now / 1000, approachStyle: approachCfg.edgeGlow,
        town, ...(edgeArrows === 'town' ? { maxTrainArrows: 0 } : {}),
        player: aboardAt ? project(aboardAt.x, aboardAt.y, iso ? 1.7 + playerZ : 0) : null,
        landing: landing && aboardPhase && !riding && landingAge < LANDING_CUE_SEC ? { result: landing.result, ageSec: landingAge } : null,
        stumble: stumbling && run ? run.stumbleTicks / Math.max(1, b.landing.stumbleTicks) : null,
        search: searching ? Math.min(1, searching.ticks / searchTicks) : null,
        overtime: meter ? overtimeText : null,
        // Out on the train in town with the law aboard (town law): how long before they see you.
        townSeen: townSeenFor(config, s.run),
        lostLoot: lostLootTextOn && spilled && ridden && (now - spilled.at) / 1000 < lostLootSec
          ? { ...project(ridden.x, ridden.y, iso ? 2.2 + isoWorld.groundZ(ridden.x, ridden.y) : 0), detail: spilled.detail, ageSec: (now - spilled.at) / 1000, sec: lostLootSec, ...(spilled.title ? { title: spilled.title } : {}) }
          : null,
      });
      if (minimap.root.visible) {
        minimap.update({
          mode, screenWidth: W, cars, committedTrain: s.run?.trainId ?? null,
          rider: ridden ? ridden : aboardAt && aboardCar ? { ...aboardAt, hx: aboardCar.ux, hy: aboardCar.uy } : null,
          view: corners,
        });
      }

      // The countdown ticks every `audio.tickEverySec` countdown seconds, then every
      // `audio.finalTickEverySec` in the last `audio.finalCountdownSec`; nothing ticks before the
      // clock starts or after the run.
      const rs = s.run;
      const clockOn = !!rs && rs.clockRunning && config.values.countdown.enabled;
      const bucket = clockOn ? tickBucket(rs.countdownSec, audioCfg) : null;
      if (bucket !== null && lastTick !== null && bucket !== lastTick && rs!.countdownSec > 0) audio.play(bucket < 0 ? 'tickFast' : 'tick', audioCfg.volume * audioCfg.tickVolume);
      lastTick = bucket;
      if (rs) lastClockTo = rs.clockTo;
      heatNotices = heatNotices.filter((n) => n.until > now);

      // Hoofbeats while the riderless horse is near and moving, louder as it closes; quieter
      // ones while you ride, slower at low speed (Devlin, M4 playtest).
      if (riderless && horse && aboardAt && horseState.speed > 0.5) {
        const d = Math.hypot(horse.x - aboardAt.x, horse.y - aboardAt.y);
        if (d < HOOFBEAT_TILES && now >= hoofAt) {
          audio.play('hoof', 0.25 + 0.75 * (1 - d / HOOFBEAT_TILES));
          hoofAt = now + HOOF_RHYTHM[hoofStep % HOOF_RHYTHM.length]! * 1000;
          hoofStep++;
        }
      } else if (ridden && rideHoofScale > 0 && horseState.speed > 0.5 && now >= hoofAt) {
        const pace = Math.min(1, horseState.speed / horseCfg.maxSpeed);
        audio.play('hoof', RIDE_HOOF_VOLUME * rideHoofScale * (0.5 + 0.5 * pace));
        hoofAt = now + (HOOF_RHYTHM[hoofStep % HOOF_RHYTHM.length]! / Math.max(0.4, pace)) * 1000;
        hoofStep++;
      }

      // The extraction horse's state, for the side panel and the prompt.
      const cdSec = call ? call.cooldownTicks / tickRateHz : 0;
      const horseLine: { text: string; kind: NoticeKind } | null = !call || riding || !aboardPhase ? null
        : call.state === 'alongside' && rs && rs.clockRunning && rs.countdownSec <= 10 && graceSec > 0
          ? { text: `Horse alongside (${sideName(call.side)}): ${(call.ticks / tickRateHz).toFixed(0)} s. At a door you get ${graceSec.toFixed(0)} s extra when time runs out`, kind: 'warn' }
        : call.blocked ? { text: `Horse ${call.blocked === 'no path' ? 'blocked: no way through' : 'stuck'}: cross to the other side of the car and whistle (F)`, kind: 'bad' }
          : call.state === 'approaching' ? { text: `Horse coming (${sideName(call.side)})`, kind: 'info' }
            : call.state === 'alongside' ? { text: `Horse alongside (${sideName(call.side)}): ${(call.ticks / tickRateHz).toFixed(0)} s`, kind: 'good' }
              : (call.state === 'leaving' || call.state === 'away') && cdSec > 0 ? { text: `Horse dropping back: whistle in ${cdSec.toFixed(1)} s`, kind: 'warn' }
                : null;
      const mountPrompt = !extracting || !call ? null
        : call.blocked ? `Your horse is stuck on the ${sideName(call.side)} side  ·  cross the car and F to call it to the other side`
        : call.state === 'alongside' ? mount?.state === 'eligible' ? 'Space: jump onto your horse!'
          : mount?.state === 'horse too far' ? 'Wait for your horse to come level with the door'
            : `Get to a door on the ${sideName(call.side)} side`
          : call.state === 'approaching' ? `Your horse is coming up the ${sideName(call.side)} side  ·  F: switch sides` : null;

      // HUD.
      const commitCfg = config.values.commit;
      // The prompt asks about committing while idle, or (with `commit.promptSwitch`) about switching
      // when the sim's prompt timer is on another train during a run.
      const askTrain = target ?? (phase !== 'idle' ? player.commitTimer?.trainId ?? null : null);
      const askTicks = player.commitTimer?.trainId === askTrain ? player.commitTimer!.ticks : 0;
      // The train an in-place cancel just left only commits on E until the rider rides out of range.
      const held = !!target && player.commitHold === target;
      // Town law: inside a town's limits the prompt waits for E and warns you'll be seen; a train with lawmen aboard says so.
      const askTrainState = askTrain ? s.world.trains.find((t) => t.id === askTrain) : undefined;
      const inTown = !!askTrainState && !!config.values.townLaw?.promptOnlyInLimits && !!trainInTownLimits(sim.map, config, askTrainState) && phase === 'idle';
      const lawOn = !!askTrainState && !!lawTownOf(sim.map, config, askTrainState);
      const askSec = held || inTown ? null : target ? commitCfg.timerSec : commitCfg.switchTimerSec;
      const declined = !!target && player.commitDeclined === target;
      const commitAsk = askTrain && !declined ? {
        title: `${target ? 'Commit to' : 'Switch to'} ${trainName(askTrain) ?? 'this train'}?${lawOn ? '  LAW ABOARD' : ''}${inTown && (config.values.townLaw?.witness.heatShare ?? 0) > 0 ? '  The town will see you: heat starts high' : ''}`,
        progress: !askSec ? null : Math.min(1, askTicks / (askSec * tickRateHz)),
        hint: [
          target ? 'E commit' : 'Tab switch',
          ...(askSec != null && askSec > 0 ? [`auto in ${Math.max(0, askSec - askTicks / tickRateHz).toFixed(1)} s`] : []),
          ...(commitCfg.closeRangeTiles != null && !held && !inTown ? [`or ride within ${commitCfg.closeRangeTiles} tiles`] : []),
          target ? 'Esc: not this one' : 'ride away to stay on yours',
        ].join('  ·  '),
      } : null;
      const outsideSpace = aboardPhase ? playerSpace(s, config, player) : null;
      const ladder = aboardPhase && !riding && run && !run.climb && !run.air ? ladderInReach(s, config, player) ?? sideLadderInReach(s, config, player) : null;
      const hatch = aboardPhase && !riding && run && !run.climb && !run.air && !ladder ? hatchInReach(s, config, player) : null;
      // Walking toward a roof end with another car beyond it: too slow to clear the gap (Devlin, PR #36 playtest).
      const walkingAtGap = (() => {
        if (!onRoofNow || !run || run.air || run.climb || run.slip || !runTrain) return false;
        const f = parseCarFrame(player.placement.frame);
        if (!f) return false;
        const mx = player.move.x / 127, my = player.move.y / 127;
        const n = Math.hypot(mx, my);
        if (n < 0.05 || n > 0.75 || Math.abs(mx) < Math.abs(my)) return false;
        const cols = trainGrid(config, runTrain.cars).carCols[f.car] ?? 0;
        // +x on the stick is toward the front (lower car x).
        const toEnd = mx > 0 ? player.placement.x : cols - player.placement.x;
        const beyond = mx > 0 ? f.car > 0 : f.car < runTrain.cars.length - 1;
        return beyond && toEnd < 3.5;
      })();
      const basePrompt = phase === 'idle'
        ? target ? '' : readTrain && distanceToTrain(s, sim.map, config, readTrain, horseState.x, horseState.y) <= commitCfg.rangeTiles && nearingTown(sim.map, config, s.world.trains.find((t) => t.id === readTrain)!)
          ? 'The train is pulling into town: wait until it is through' : `Ride within ${commitCfg.rangeTiles} tiles of a train to commit`
        : phase === 'approach' ? check && check.state !== 'too far' ? `Space: jump${check.target === 'platform' ? ' for the platform' : check.target === 'ladder' ? ' for the ladder' : ''}!`
          : readShut ? outsideBoarding ? 'The train shut its doors: board at a platform or ladder, or Tab to another train' : 'The train shut its doors: Tab to another train'
          : outsideBoarding ? 'Ride beside a door, platform or ladder and match the train\'s speed' : 'Ride beside a door and match the train\'s speed'
          : phase === 'boarding' ? 'Thrown clear: the horse is stunned'
            : aboardPhase ? run?.climb ? run.climb.end === 'hatch' ? `${run.climb.to === 'roof' ? 'Climbing out through the hatch' : 'Lowering yourself through the hatch'}...` : `Climbing ${run.climb.to === 'roof' ? 'up to the roof' : 'down'}...`
              : run?.air ? 'In the air!'
              : run?.slip ? 'SLIPPING: push away from the edge to lean into the curve'
              : stumbling ? 'Stumbling: you landed off balance'
              : mountPrompt ? mountPrompt
              : searching ? `Searching... keep holding E (${(searchTicks / tickRateHz).toFixed(1)} s)`
                : reachLoot ? lootPrompt(reachLoot.item, reachLoot.hidden)
                  : onRoofNow && hatch ? 'E: drop in through the hatch (loud, and you stagger as you land)'
                  : hatch ? 'E: climb out through the roof hatch'
                  : onRoofNow ? `ON THE ROOF: guards inside cannot see you, the one below can hear you. ${ladder ? 'E: climb down here' : walkingAtGap ? 'Walking is too slow to clear the gap: hold Shift to run, then Space' : 'Slower going; run (Shift) and Space to jump the gap'}${crouched ? '  ·  crouched: quiet, low on the edges' : ''}`
                  : ladder ? 'E: climb the ladder to the roof'
                  : outsideSpace === Space.Ledge ? 'On the ledge: slow and quiet, but guards see you through the windows and doors. Watch for trackside rocks'
                  : outsideSpace === Space.Platform || outsideSpace === Space.Coupling ? 'On the platform: walk only, and guards see you through the end door. Through it, across the coupling, or round the corner onto a ledge'
                  : crouched ? `Crouched: creeping quietly, hidden behind crates, barrels and benches. ${crouchMode === 'hold' ? 'Let go of C' : 'C'} to stand`
                    : `Aboard car ${aboardCar?.index ?? '?'}: WASD walk, Shift run, C crouch, hold E on loot, F whistle for your horse` : '';
      const carried = run?.carried ?? [];
      if (run) carriedCount = carried.length;
      // Thrown off with loot: F gets away with it (cashOut).
      const cashHint = (phase === 'approach' || phase === 'boarding') && carried.length > 0 && config.values.cashOut.enabled
        ? bankAtCamp ? `F: ride off with $${carriedValue(config, carried)} (stash it when you make camp)` : `F: get away with $${carriedValue(config, carried)}` : '';
      // Making camp (stakes PR): off a run on the horse, whether you can camp here, and the hold's progress.
      const campHere = bankAtCamp && !s.run && physical ? campView(s, sim.map, config, player) : null;
      const campWhy = campHere ? campCheck(s, sim.map, config, player) : null;
      const tickets = config.values.life.tickets;
      // Tickets out (life PR): at a town's station, or at camp on a map with no towns.
      const ticketHint = tickets.length && !isPractice(config) ? `T: a ticket out of the territory (${tickets.length > 1 ? 'from ' : ''}$${tickets[0]!.price.toLocaleString('en-US')})` : '';
      const campHint = !campHere ? '' : player.campedAt ? (campHere.town ? `${townName(campHere.town)}${ticketHint ? `  ·  ${ticketHint}` : ''}` : !towns.length && ticketHint ? `At camp  ·  ${ticketHint}` : '') : player.campHoldTicks > 0
        ? `Making camp... ${Math.round((player.campHoldTicks / Math.max(1, config.values.bank.campHoldTicks)) * 100)}%`
        : campWhy === 'too close to the line' ? `Too close to the line to camp (${Math.floor(campHere.distance)} of ${Math.ceil(campHere.need)} tiles${campHere.cover ? ', in cover' : ''})`
          : campWhy === 'train sees you' ? 'The train you robbed can see you'
            : campWhy === 'bad ground' ? 'Too wet to camp here: find dry ground'
            : campHere.town ? (campWhy === 'moving' ? `${townName(campHere.town)}: stop and hold C to take the stage home` : campWhy ? '' : `${townName(campHere.town)}: hold C to take the stage home (bank everything, heal)${ticketHint ? `  ·  ${ticketHint}` : ''}`)
            : campWhy === 'moving' ? `Safe to camp here: stop and hold C${campHere.fee ? ` (supplies $${campHere.fee})` : ''}` : campWhy ? '' : `Safe to camp: hold C${campHere.fee ? ` (supplies $${campHere.fee})` : ''}`;
      const switchPrompt = candidate && phase !== 'idle' && !commitAsk ? `${basePrompt}  ·  Tab: switch to the outlined train` : basePrompt;
      const prompt = [switchPrompt, cashHint, phase === 'idle' ? campHint : ''].filter(Boolean).join('  ·  ');
      const bag = player.saddlebag, stashed = player.stash.value;
      const bagWhere = !campHere ? 'make camp to stash it' : campHere.town ? 'stage home here' : campWhy === 'too close to the line' ? `too close to the line (${Math.floor(campHere.distance)}/${Math.ceil(campHere.need)})` : campWhy === 'train sees you' ? 'the train can see you' : campWhy === 'bad ground' ? 'too wet to camp' : campWhy === 'already camped' ? 'camped here' : !campWhy || campWhy === 'moving' ? 'safe to camp' : 'make camp to stash it';
      // Two numbers (camping doc rule 1): what rides with you, and what waits at camp to bank in town.
      const saddlebag = bankAtCamp && (bag.value > 0 || stashed > 0)
        ? { text: [bag.value > 0 ? `SADDLEBAG $${bag.value}  ·  ${bagWhere}` : '', stashed > 0 ? `STASH $${stashed}  ·  ${campHere?.town ? 'stage home here' : 'bank it: stage home from a town'}` : ''].filter(Boolean).join('\n') }
        : null;
      const weight = carriedWeight(config, carried);
      const carry = run ? {
        value: carriedValue(config, carried), weight, items: carried.length, maxWeight: config.values.carry.maxWeight, maxItems: config.values.carry.maxItems,
        limit: config.values.carry.limitEnabled, speed: carriedSpeedScale(config, carried),
        rocks: config.values.verbs.throw.perRun > 0 ? rocksLeft(config, run.throwsUsed ?? 0) : null,
        // Carrying something with a guard after you: say what being caught would cost.
        atRisk: carried.length > 0 && (s.run?.guards ?? []).some((g) => g.state === 'alert'),
      } : null;
      const heading = ((Math.atan2(horseState.hx, -horseState.hy) * 180) / Math.PI + 360) % 360;
      const train = s.world.trains.find((t) => t.id === readTrain);
      // The boost readout while riding: ready, the burst running down, or the cooldown filling.
      const bc = horseCfg.boost;
      const boostView = !bc.enabled || !physical ? null
        : horseState.boostTicks > 0 ? { state: 'active' as const, share: horseState.boostTicks / Math.max(1, bc.durationTicks), text: 'BOOST' }
          : horseState.boostCooldownTicks > 0 ? { state: 'cooldown' as const, share: 1 - horseState.boostCooldownTicks / Math.max(1, bc.cooldownTicks), text: `boost ${(horseState.boostCooldownTicks / tickRateHz).toFixed(1)} s` }
            : { state: 'ready' as const, share: 1, text: 'Shift boost ready' };
      const debugBarDisplay = showDebug && debugBar.childElementCount > 0 ? 'flex' : 'none';
      if (debugBar.style.display !== debugBarDisplay) debugBar.style.display = debugBarDisplay;
      const lapse = timelapse;
      const timelapseNow = lapse && timelapseMs > 0 ? Math.min(1, (now - lapse.at) / timelapseMs) : null;
      if (timelapseNow === 1) timelapse = null;
      hud.update({
        phase,
        boost: boostView,
        // A day's health bar is always up; a run's only during the run.
        health: run || config.values.health.scope === 'day' ? { now: player.health, max: config.values.health.max, ...(config.values.health.scope === 'day' ? { day: player.day, label: dayLabel(config.values.life, player) } : {}) } : null,
        carry,
        inventory: !inventoryOpen ? null : carried.length === 0 ? { title: 'Inventory: empty  (I closes)', items: [] }
          : { title: 'Inventory: 1-9 drops that item  (I closes)', items: [...carried.slice(0, 9).map((id, i) => `${i + 1}  ${itemName(id)}  $${config.values.items[id]?.value ?? 0}  wt ${config.values.items[id]?.weight ?? 0}`),
            ...(carried.length > 9 ? [`+${carried.length - 9} more (X drops the last)`] : [])] },
        hit: hitAge !== null,
        prompt,
        commitAsk,
        notice: now < noticeUntil ? notice : '',
        noticeKind,
        controls,
        sun: !dayClockOn(config) ? null : timelapseNow !== null ? timelapseView(lapse!.from, config.values.day.dawnHour, config.values.day.nightfallHour, timelapseNow)
          : sunView(dayClock(config, player), config.values.day.duskSec, !!s.run?.players[player.id]),
        eta: showTownEta ? townEta({
          map: sim.map, config, seed: s.seed, tick: lineTime(s), towns, clockTo: rs?.clockTo, riderAlong,
          train: rs ? (s.world.trains.find((t) => t.id === rs.trainId) ?? null) : null, typeName: (type) => showNames ? config.values.trains[type]?.name ?? null : null,
        }) : null,
        clock: rs && config.values.countdown.enabled ? { sec: rs.countdownSec, total: rs.countdownTotalSec, ...(rs.clockTo !== undefined ? { to: placeName(rs.clockTo) } : {}), ...(rs.clockTo !== undefined && rs.clockTo !== 'end' && townZones.some((z) => z.id === rs.clockTo) ? { label: `law boards at ${placeName(rs.clockTo)}` } : {}), ...(rs.law ? { law: placeName(rs.law.town) } : {}) } : null,
        heat: rs ? { now: rs.heat, cfg: config.values.heat } : null,
        wanted: { level: runWantedLevel(s, config), max: wantedCfg.maxLevel, practice: isPractice(config) },
        // The saved bank (a replay shows the bank its log started from, as it changed).
        bank: s.persistent.bank,
        saddlebag,
        heatNotices: heatNotices.map((n) => n.text),
        alarm: now - alarmAt < ALARM_EDGE_MS,
        horse: horseLine,
        lootTotal: lootTotal && (now - lootTotal.at) / 1000 < lootTotalSec ? { title: lootTotal.title, detail: lootTotal.detail } : null,
        place: townBanner ?? place.banner,
        debug: !showDebug ? null : [
          `tick ${s.tick}  tick time ${host.tickMs.toFixed(3)} ms  fps ${host.fps.toFixed(0)}`,
          // While capped at 30 fps every frame takes about 33 ms, so count frames that missed the cap instead.
          frameTimes.text(app.ticker.maxFPS > 0 && app.ticker.maxFPS <= 40 ? 50 : 33),
          `graphics ${graphics} (G)  ground resolution ${groundRes.toFixed(3).replace(/\.?0+$/, '')}${fixedScale !== null ? ' (?renderScale)' : ''}${capFps ? `  cap ${capFps} (J)` : ''}`,
          `seed ${host.seed}  config ${config.hash}  state ${sim.hash()}`,
          `preset ${config.preset}  ${variantText}`,
          `map ${map.id} ${map.size.cols}x${map.size.rows}${/^(gen|line):/.test(map.source.file) ? `  (${map.source.file})` : ''}  route ${routeText}`,
          ...(place.current ? [`stretch ${place.current.id} ${place.current.name} (${place.current.profile}, ${place.current.pace})  zoom limit ${hudCfg.stretchZoom} ${place.zoomFloor ? place.zoomFloor.toFixed(2) : 'none'}`] : []),
          `view ${mode} (V)  zoom ${zoom.toFixed(2)}x${zoomLocked ? ` (run: ${clampRunZoom(0, runZoom(mode), runZoomRange).toFixed(2)}-${clampRunZoom(Infinity, runZoom(mode), runZoomRange).toFixed(2)}x)` : ''}  map overlay ${(iso ? isoWorld.mapOverlay : topdownOverlay).visible ? 'on' : 'off'} (O)  zones ${topdownView.zones.visible ? 'on' : 'off'} (B)`,
          `horse ${horseState.speed.toFixed(2)} tiles/s${horseState.boostTicks > 0 ? ' BOOST' : ''}${horseCfg.throttleModel === 'cruise' ? ` (target ${horseState.cruiseTarget.toFixed(2)})` : ''}  heading ${heading.toFixed(0)}°  at ${horseState.x.toFixed(1)}, ${horseState.y.toFixed(1)} on ${TERRAIN_NAMES[terrainAt(sim.map, horseState.x, horseState.y)]}`,
          `run: ${phase.toUpperCase()}  wanted ${runWantedLevel(s, config)}${isPractice(config) ? ' (forced: practice)' : ''}  saved: wanted ${s.persistent.wantedLevel} bank $${s.persistent.bank} lifetime $${s.persistent.lifetimeEarned}${s.run ? `  train ${s.run.trainId}  jumps ${run?.boardingAttempts ?? 0}` : ''}${run && run.stumbleTicks > 0 ? '  STUMBLE' : ''}${horseState.stunTicks > 0 ? `  STUNNED ${(horseState.stunTicks / tickRateHz).toFixed(1)} s` : ''}${phase === 'aboard' ? `  at ${player.placement.frame} cell ${player.placement.x.toFixed(1)}, ${player.placement.y.toFixed(1)}` : ''}`,
          check ? `boarding: ${check.state.toUpperCase()}  ${check.side} side  door ${Number.isFinite(check.distance) ? check.distance.toFixed(1) : '-'} tiles (range ${b.rangeTiles})  speed vs train ${check.speedDelta >= 0 ? '+' : ''}${check.speedDelta.toFixed(2)} (±${b.speedToleranceTilesPerSec})  in zone ${zoneSec.toFixed(1)} s, best ${bestZoneSec.toFixed(1)} s` : 'boarding: -',
          rs ? `countdown ${rs.countdownSec.toFixed(1)}/${rs.countdownTotalSec.toFixed(0)} s${rs.clockRunning ? '' : ' (waiting to start)'}  heat ${rs.heat.toFixed(1)}/${config.values.heat.maxHeat} (${heatBand(rs.heat, config.values.heat)})  grace ${rs.graceTicks}/${config.values.countdown.graceTicks} ticks  boarding resistance ${config.values.heat.boardingResistanceAt == null ? 'off' : boardingResistanceActive(rs, config.values.heat) ? 'ACTIVE' : `at ${config.values.heat.boardingResistanceAt}`}  audio ${audio.muted ? 'muted (M)' : 'on (M)'}` : '',
          meter ? `meter ${meter.position.toFixed(2)}${!meter.sweeping ? ' (parked: ride within range of a door)' : meter.matched ? ' (speed matched: slow)' : ' (speed off: fast)'}  good ${meter.good[0].toFixed(2)}-${meter.good[1].toFixed(2)}  perfect ${meter.perfect[0].toFixed(2)}-${meter.perfect[1].toFixed(2)}` : '',
          `steering ${horseCfg.steering}  throttle ${horseCfg.throttleModel}${train ? `  train ${train.id} at ${train.d.toFixed(1)} tiles, ${config.values.trains[train.type]!.speedTilesPerSec} tiles/s` : ''}`,
          call && s.run ? `extraction: horse ${call.state.toUpperCase()} ${call.side}  ${(call.ticks / tickRateHz).toFixed(1)} s${call.blocked ? `  BLOCKED ${call.blocked}` : ''}  whistles ${call.whistles}  mounts ${call.mountAttempts}  cooldown ${cdSec.toFixed(1)} s${mount ? `  mount ${mount.state}${Number.isFinite(mount.horseDistance) ? ` ${mount.horseDistance.toFixed(1)} tiles` : ''}` : ''}` : '',
          s.run && s.run.guards.length ? `guards (${config.values.ai.guardCatch}): ${s.run.guards.map((g) => `${g.id} car ${g.car} ${g.state}${g.state === 'suspicious' ? ` ${g.sightTicks}/${config.values.ai.alertAfterTicks}` : ''}`).join(', ')}  cones ${showCones ? (faintCones ? 'faint' : 'on') : 'off'}` : '',
          s.run ? `loot: ${lootLeft.length} left in the train (${lootLeft.filter((l) => l.hidden).length} hidden)  carried ${carried.length} items, ${weight.toFixed(1)} weight, $${carry?.value ?? 0}${searching ? `  searching loot ${searching.loot} ${searching.ticks}/${searchTicks} ticks` : ''}` : '',
          ...(riderAlong !== null && towns.length ? [timetableText(sim.map, config, s.seed, lineTime(s), towns.find((t) => t.end !== 'start' && t.d + t.radiusTiles > riderAlong) ?? towns.at(-1)!)] : []),
          ...(host.recentEvents.length ? ['recent events:', ...host.recentEvents.slice(-4)] : []),
        ].filter(Boolean).join('\n'),
      });
    },
  };
}
