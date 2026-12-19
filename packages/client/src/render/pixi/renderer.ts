import { Container } from 'pixi.js';
import { createWorldScene } from './iso/worldScene';
import { LowResPass } from './lowResPass';
import { createScreenOverlay, type DistanceCue, type ScreenOverlayInput, type TownPointer, type TrainPointer } from './screenOverlay';
import { createWorldView } from './topdown/worldView';
import { createStreamedOverlayGround, drawMapOverlay } from './topdown/mapOverlay';
import { createMinimap } from './minimap';
import { pixiApp, WORLD_BACKGROUND } from './view';
import { rendererDebugLines, FrameTimes, type RendererDebugStats } from '../../present/debug';
import { isoProjection, isoX, isoY, TOPDOWN_PX, viewProjection } from '../../projection';
import type { Camera } from '../../projection';
import type { MinimapInput, OverlayFrame, PointerInput, RenderFrame, RenderWorldSetup, Renderer, RenderView, WorldSceneInput } from '../types';

const FAR_FPS_ZOOM = 0.7;
const SCREEN_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;

function bounds(points: readonly { x: number; y: number }[]) {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function screenOverlay(frame: OverlayFrame, camera: Camera, view: RenderFrame['view']): ScreenOverlayInput {
  const projection = viewProjection(view, camera);
  const project = (point: { x: number; y: number; z?: number }) => projection.worldToScreen(point.x, point.y, point.z ?? 0);
  const camp = frame.camp && (() => {
    const at = project(frame.camp.at);
    const across = project({ ...frame.camp.at, x: frame.camp.at.x + 1 });
    const scale = Math.max(6, Math.hypot(across.x - at.x, across.y - at.y));
    return { x: at.x + 2.2 * scale, y: at.y, progress: frame.camp.progress, scale, t: frame.camp.t };
  })();
  const distanceCue: DistanceCue | null = frame.distanceCue
    ? { from: project(frame.distanceCue.from), to: project(frame.distanceCue.to), distanceTiles: frame.distanceCue.distanceTiles }
    : null;
  const trains: TrainPointer[] = frame.trains.map((train) => {
    const at = project(train.at);
    const shut = train.shut && project(train.shut.at);
    return {
      id: train.id, name: train.name, sx: at.x, sy: at.y, distanceTiles: train.distanceTiles,
      ...(train.service ? { service: train.service } : {}),
      committed: train.committed, candidate: train.candidate,
      ...(train.shut && shut ? { shut: { text: train.shut.text, x: shut.x, y: shut.y + (train.shut.offsetY ?? 0) } } : {}),
    };
  });
  const town: TownPointer | null | undefined = frame.town ? (() => {
    const at = project(frame.town!.at);
    return { name: frame.town!.name, sx: at.x, sy: at.y, distanceTiles: frame.town!.distanceTiles };
  })() : frame.town;
  return {
    width: frame.width, height: frame.height,
    horse: frame.horse ? project(frame.horse) : null,
    meter: frame.meter, check: frame.check, toleranceTilesPerSec: frame.toleranceTilesPerSec, showSpeed: frame.showSpeed,
    trains, maxTrainArrows: frame.maxTrainArrows,
    signs: frame.signs?.map((sign) => {
      const at = project(sign.at);
      return { text: sign.text, sx: at.x, sy: at.y, ...(sign.colour === undefined ? {} : { colour: sign.colour }) };
    }),
    town,
    player: frame.player ? project(frame.player) : null,
    landing: frame.landing, stumble: frame.stumble, distanceCue,
    search: frame.search,
    lostLoot: frame.lostLoot ? { ...project(frame.lostLoot.at), detail: frame.lostLoot.detail, ageSec: frame.lostLoot.ageSec, sec: frame.lostLoot.sec, ...(frame.lostLoot.title ? { title: frame.lostLoot.title } : {}) } : null,
    townSeen: frame.townSeen, overtime: frame.overtime, camp,
    approach: frame.approach, timeSec: frame.timeSec, approachStyle: frame.approachStyle,
  };
}

export class PixiRenderer implements Renderer {
  private readonly app: ReturnType<typeof pixiApp>;
  private readonly isoWorld: ReturnType<typeof createWorldScene>;
  private readonly topdown = new Container();
  private readonly topdownOverlay = new Container();
  private readonly topdownView: ReturnType<typeof createWorldView>;
  private readonly overlay: ReturnType<typeof createScreenOverlay>;
  private readonly minimap: ReturnType<typeof createMinimap>;
  private readonly groundPass: LowResPass;
  private readonly landPass: LowResPass;
  private readonly overlayGround: ReturnType<typeof createStreamedOverlayGround> | null;
  private readonly map: RenderWorldSetup['map'];
  private readonly scenery: RenderWorldSetup['scenery'];
  private topdownDrawn = false;
  private lastDebugStats: RendererDebugStats | null = null;
  private readonly frameTimes = new FrameTimes();
  private readonly pointerDisposers = new Set<() => void>();

  constructor(view: RenderView, setup: RenderWorldSetup) {
    this.app = pixiApp(view);
    this.map = setup.map;
    this.scenery = setup.scenery;
    this.isoWorld = createWorldScene(
      setup.map, setup.content, setup.scenery, setup.groundSeed,
      (ctx) => this.app.renderer.graphicsContext.updateGpuContext(ctx),
      setup.facts,
    );
    this.groundPass = new LowResPass(this.app.renderer, this.isoWorld.root, this.isoWorld.back.ground, WORLD_BACKGROUND);
    this.landPass = new LowResPass(this.app.renderer, this.isoWorld.root, this.isoWorld.back.land, null);
    this.overlayGround = setup.facts.tiles.streamed ? createStreamedOverlayGround(setup.map, setup.facts.tiles, setup.scenery) : null;
    this.topdownView = createWorldView(setup.content);
    this.topdown.addChild(this.topdownOverlay, this.topdownView.layer);
    this.overlay = createScreenOverlay();
    this.minimap = createMinimap(setup.map, setup.scenery, setup.facts.tiles);
    this.app.stage.addChild(this.isoWorld.root, this.topdown, this.overlay.root, this.minimap.root);
  }

  size(): { width: number; height: number } {
    return { width: this.app.screen.width, height: this.app.screen.height };
  }

  screenToWorld(x: number, y: number, camera: Camera, view: RenderFrame['view']): { x: number; y: number } {
    return viewProjection(view, camera).screenToWorld(x, y);
  }

  screenDirToWorld(dx: number, dy: number, camera: Camera, view: RenderFrame['view']): [number, number] {
    return viewProjection(view, camera).keyDirToWorld(dx, dy);
  }

  onPointer(listener: (input: PointerInput) => void): () => void {
    const canvas = this.app.canvas;
    const move = (event: PointerEvent) => listener({ type: 'move', x: event.offsetX, y: event.offsetY, button: event.button });
    const leave = (event: PointerEvent) => listener({ type: 'leave', x: event.offsetX, y: event.offsetY, button: event.button });
    const down = (event: PointerEvent) => listener({ type: 'down', x: event.offsetX, y: event.offsetY, button: event.button });
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('pointerdown', down);
    // A right click throws the rock in the combat test: no browser menu over the game.
    const menu = (event: Event) => event.preventDefault();
    canvas.addEventListener('contextmenu', menu);
    const dispose = () => {
      canvas.removeEventListener('contextmenu', menu);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('pointerdown', down);
      this.pointerDisposers.delete(dispose);
    };
    this.pointerDisposers.add(dispose);
    return dispose;
  }

  render(frame: RenderFrame): void {
    const { width, height } = this.size();
    const iso = frame.view === 'iso';
    const projection = viewProjection(frame.view, frame.camera);
    const corners = SCREEN_CORNERS.map(([x, y]) => projection.screenToWorld(x * width, y * height));
    const viewBox = bounds(corners);

    this.isoWorld.root.visible = iso;
    this.topdown.visible = !iso;
    this.isoWorld.mapOverlay.visible = frame.toggles.isoMapOverlay;
    this.topdownOverlay.visible = frame.toggles.topdownMapOverlay;
    this.isoWorld.zoneOverlay.visible = frame.toggles.zones;
    this.topdownView.zones.visible = frame.toggles.zones;
    this.minimap.root.visible = frame.toggles.minimap;

    if (!iso && !this.topdownDrawn) {
      if (this.overlayGround) this.topdownOverlay.addChild(this.overlayGround.layer);
      this.topdownOverlay.addChild(drawMapOverlay(this.map, this.scenery, !this.overlayGround));
      this.topdownDrawn = true;
    }
    if (!iso && this.overlayGround && this.topdownOverlay.visible) this.overlayGround.cull(viewBox);

    if (iso) {
      const { cullZoom, ...world } = frame.world;
      const cullView = cullZoom === undefined ? undefined
        : bounds(SCREEN_CORNERS.map(([x, y]) => isoProjection({ ...frame.camera, zoom: cullZoom }).screenToWorld(x * width, y * height)));
      const sceneInput: WorldSceneInput = { ...world, view: viewBox, cullView };
      this.isoWorld.farDetailZoom = frame.renderer.farDetailZoom;
      this.isoWorld.update(sceneInput);
      this.isoWorld.root.scale.set(frame.camera.zoom);
      this.isoWorld.root.pivot.set(isoX(frame.camera.x, frame.camera.y), isoY(frame.camera.x, frame.camera.y));
      this.isoWorld.root.position.set(width / 2, height / 2);
      this.groundPass.update(frame.renderer.groundResolution, frame.renderer.antialias, width, height);
      this.landPass.update(frame.renderer.groundResolution, frame.renderer.antialias, width, height);
    } else {
      this.topdownView.update(frame.topdown.cars, frame.topdown.input);
      this.topdown.scale.set(TOPDOWN_PX * frame.camera.zoom);
      this.topdown.pivot.set(frame.camera.x, frame.camera.y);
      this.topdown.position.set(width / 2, height / 2);
    }

    this.overlay.update(screenOverlay(frame.overlay, frame.camera, frame.view));
    if (frame.minimap) this.minimap.update({ ...frame.minimap, view: corners } satisfies MinimapInput);

    const cap = frame.renderer.capFps && frame.camera.zoom <= FAR_FPS_ZOOM + 1e-3 ? frame.renderer.capFps : 0;
    this.app.ticker.maxFPS = cap ? cap * 1.06 : 0;
    if (frame.renderer.frameMs !== null) this.frameTimes.add(frame.renderer.frameMs);
    this.lastDebugStats = {
      fps: frame.renderer.fps,
      frames: this.frameTimes.text(cap > 0 && cap <= 40 ? 50 : 33),
      graphics: frame.renderer.graphics,
      groundResolution: frame.renderer.groundResolution,
      scaleFromUrl: frame.renderer.scaleFromUrl,
      capFps: frame.renderer.capFps,
    };
  }

  debugLines(): string[] {
    return this.lastDebugStats ? rendererDebugLines(this.lastDebugStats) : [];
  }

  dispose(): void {
    for (const dispose of [...this.pointerDisposers]) dispose();
  }
}

export function createPixiRenderer(view: RenderView, setup: RenderWorldSetup): Renderer {
  const renderer = new PixiRenderer(view, setup);
  view.onDispose(() => renderer.dispose());
  return renderer;
}
