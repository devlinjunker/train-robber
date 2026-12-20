// The renderer boundary: what the host app and the game client may know about whatever draws the
// game. Nothing here names Pixi (or Three) types, and depcruise keeps it that way
// (docs/architecture/renderer-decoupling-audit.md).
import type { MapDef, SceneryDef } from '@train-robber/config';
import type { BoardingCheck, CarCatalog, CarPose, CellTypeDef, SimConfig } from '@train-robber/sim';
import type { ApproachCue } from '../approach';
import type { TrainFocus } from '../cues';
import type { ConeView, GuardView } from '../guards';
import type { ActorPose } from '../interp';
import type { WorldFacts } from '../present/worldFacts';
import type { Camera, KeyDiagonals } from '../projection';

/** One displayed frame's timing, from the renderer's display loop. */
/** The livery yard as the view draws it; world tiles. */
export interface LiveryView {
  centre: { x: number; y: number };
  half: number;
  posts: readonly { x: number; y: number }[];
  rails: readonly { x0: number; y0: number; x1: number; y1: number }[];
  buildings: readonly { kind: 'stable' | 'haystack' | 'shack' | 'wagon'; x: number; y: number; ux: number; uy: number; halfLength: number; halfWidth: number; heightTiles: number }[];
  hand: { x: number; y: number; fx: number; fy: number };
  trough: { x: number; y: number };
  /** Ring the trough: the test still waits for an answer. */
  ring: boolean;
}

export interface FrameTiming {
  /** Milliseconds since the last frame, as the display loop reports it for animation (Pixi's `deltaMS`). */
  deltaMs: number;
  /** Milliseconds since the last frame, uncapped, for frame-time stats (Pixi's `elapsedMS`). */
  elapsedMs: number;
  /** The display loop's current frames per second. */
  fps: number;
}

export interface WorldSceneInput {
  cars: readonly CarPose[];
  horse: ActorPose | null;
  riderless?: boolean;
  stunned: boolean;
  hitAge: number | null;
  stumbling: boolean;
  crouched?: boolean;
  perfectAge: number | null;
  check: BoardingCheck | null;
  trainId: string | null;
  rangeTiles: number;
  timeSec: number;
  frameMs?: number;
  aboard: { trainId: string; index: number; x: number; y: number; roof?: boolean; climb?: number | null; sideClimb?: boolean; lift?: number } | null;
  slipping?: boolean;
  jumpCue?: { x: number; y: number; z: number; kind: 'roof' | 'drop' | 'fall' } | null;
  focus: TrainFocus;
  horseSpeed: number;
  inMud: boolean;
  boosting?: boolean;
  noise?: { x: number; y: number; r: number; running: boolean; roof?: boolean } | null;
  hatches?: readonly { x: number; y: number; ux: number; uy: number; open: boolean }[];
  aim?: { x: number; y: number; atMouse: boolean } | null;
  /**
   * The livery yard you start a first save in (the steering test): corral fence, stable, hay, the
   * stable hand and the trough, with a ring at the trough while the test waits for an answer.
   */
  livery?: LiveryView | null;
  rock?: { x: number; y: number; age: number } | null;
  gap?: { trainId: string; index: number; x: number; y: number; distance: number } | null;
  view: { x0: number; y0: number; x1: number; y1: number };
  cullView?: { x0: number; y0: number; x1: number; y1: number };
  zooming?: boolean;
  zoom?: number;
  closedTrains?: ReadonlySet<string>;
  loot: readonly { id: number; x: number; y: number; item: string; hidden: boolean }[];
  searching: number | null;
  inReach: number | null;
  guards?: readonly GuardView[];
  cones?: readonly ConeView[] | null;
  throughGuards?: readonly GuardView[];
  throughCones?: readonly ConeView[] | null;
  platformLawmen?: readonly { x: number; y: number; fx: number; fy: number }[];
  peeks?: readonly { trainId: string; index: number; along0: number; along1: number }[];
}

export interface SceneContent {
  catalog: CarCatalog;
  cellTypes: readonly CellTypeDef[];
  items: Readonly<Record<string, { weight: number; category: string }>>;
  carHeight: number;
  farDetailOverride: number | null;
  landBandsOff: boolean;
  boostDust?: number;
  stretchSigns?: boolean;
  townLimits?: { before: number; after: number } | null;
  outside?: Pick<SimConfig['values']['outside'], 'ledges' | 'platformDepthTiles' | 'couplingGapTiles' | 'gangwayWidthTiles' | 'ledgeWidthTiles'>;
  boardingTargets?(car: CarPose): readonly { id: string; side: 'left' | 'right'; x: number; y: number }[];
  roof?: Pick<SimConfig['values']['outside']['roof'], 'enabled' | 'ladderEnds' | 'ladderRow'> & {
    hasLadder?(trainId: string, index: number, end: 'front' | 'rear'): boolean;
    sideLadders?(trainId: string, index: number): readonly { side: 'left' | 'right'; x: number }[];
  };
}

export interface ViewInput {
  horse: { x: number; y: number; hx: number; hy: number } | null;
  check: BoardingCheck | null;
  rangeTiles: number;
  aboard: { x: number; y: number } | null;
  loot?: readonly { car: number; x: number; y: number; item: string; hidden: boolean }[];
  trainId?: string | null;
  horseFlash?: number | null;
  playerFlash?: number | null;
  crouched?: boolean;
  onRoof?: boolean;
  focus?: TrainFocus;
  guards?: readonly GuardView[];
  cones?: readonly ConeView[] | null;
  noise?: { x: number; y: number; r: number; running: boolean } | null;
  closedTrains?: ReadonlySet<string>;
}

export type MinimapMode = 'iso' | 'topdown';

export interface MinimapInput {
  mode: MinimapMode;
  screenWidth: number;
  cars: readonly CarPose[];
  committedTrain: string | null;
  rider: { x: number; y: number; hx: number; hy: number } | null;
  view: readonly { x: number; y: number }[];
}

export interface WorldAnchor {
  x: number;
  y: number;
  z?: number;
}

export interface MeterView {
  position: number;
  perfect: [number, number];
  good: [number, number];
  sweeping: boolean;
  matched: boolean;
}

export interface OverlayFrame {
  width: number;
  height: number;
  horse: WorldAnchor | null;
  meter: MeterView | null;
  check: BoardingCheck | null;
  toleranceTilesPerSec: number;
  showSpeed: boolean;
  trains: readonly {
    id: string;
    name: string | null;
    at: WorldAnchor;
    distanceTiles: number;
    service?: string;
    committed: boolean;
    candidate: boolean;
    shut?: { text: string; at: WorldAnchor; offsetY?: number };
  }[];
  maxTrainArrows?: number;
  signs?: readonly { text: string; at: WorldAnchor; colour?: number }[];
  town?: { name: string; at: WorldAnchor; distanceTiles: number } | null;
  player: WorldAnchor | null;
  landing: { result: 'perfect' | 'good'; ageSec: number } | null;
  stumble: number | null;
  distanceCue?: { from: WorldAnchor; to: WorldAnchor; distanceTiles: number } | null;
  search: number | null;
  lostLoot?: { at: WorldAnchor; detail: string; ageSec: number; sec: number; title?: string } | null;
  townSeen?: { left: number; seen: boolean } | null;
  overtime?: string | null;
  camp?: { at: WorldAnchor; progress: number; t: number } | null;
  approach?: readonly ApproachCue[];
  timeSec?: number;
  approachStyle?: { far: { scale: number; opacity: number; pulseHz: number }; near: { scale: number; opacity: number; pulseHz: number } };
}

export interface RenderFrame {
  timeSec: number;
  view: 'iso' | 'topdown';
  camera: Camera;
  world: Omit<WorldSceneInput, 'view' | 'cullView'> & { cullZoom?: number };
  topdown: { cars: readonly CarPose[]; input: ViewInput };
  overlay: OverlayFrame;
  minimap: Omit<MinimapInput, 'view'> | null;
  toggles: {
    isoMapOverlay: boolean;
    topdownMapOverlay: boolean;
    zones: boolean;
    minimap: boolean;
    cones: 'faint' | 'on' | 'off';
  };
  renderer: {
    /** This frame's time for the frame-time stats, or null to leave it out (the first frame back after the tab was hidden). */
    frameMs: number | null;
    fps: number;
    graphics: string;
    groundResolution: number;
    scaleFromUrl: boolean;
    capFps: number;
    antialias: boolean;
    farDetailZoom: number;
  };
}

export interface RenderWorldSetup {
  map: MapDef;
  content: SceneContent;
  scenery: SceneryDef | null;
  groundSeed: number | null;
  facts: WorldFacts;
}

export interface PointerInput {
  type: 'move' | 'leave' | 'down';
  x: number;
  y: number;
  button: number;
}

export interface Renderer {
  size(): { width: number; height: number };
  render(frame: RenderFrame): void;
  screenToWorld(x: number, y: number, camera: Camera, view: RenderFrame['view']): { x: number; y: number } | null;
  screenDirToWorld(dx: number, dy: number, camera: Camera, view: RenderFrame['view'], diagonals?: KeyDiagonals): [number, number];
  onPointer(listener: (input: PointerInput) => void): () => void;
  debugLines(): string[];
  dispose(): void;
}

export type RendererFactory = (view: RenderView, setup: RenderWorldSetup) => Renderer;

/**
 * The drawing surface and its display loop, as the host holds it. The renderer implementation
 * creates one per page (`createPixiView`); the game client, the replay viewer or the `?car=` scene
 * then draws on it. The host runs its fixed-step sim loop from `onFrame`, so the sim's clock never
 * depends on a renderer type.
 */
export interface RenderView {
  /** Calls `onFrame` once per displayed frame, in the order added, until the returned function is called. */
  onFrame(onFrame: (timing: FrameTiming) => void): () => void;
  /** Registers cleanup tied to the view's lifetime. */
  onDispose(dispose: () => void): () => void;
  /** An error over the canvas, for a setup or map that failed to load. */
  showFatal(message: string): void;
  /** Stops the display loop, removes the canvas and frees what the renderer holds. Safe to call twice. */
  dispose(): void;
}
