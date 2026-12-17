// The Pixi implementation of the render view: the Application, its canvas and its ticker. The host
// only ever sees it as a RenderView; Pixi code in the client reaches the Application through
// `pixiApp`. Everything that imports pixi.js moves under render/pixi/ step by step
// (docs/architecture/renderer-decoupling-audit.md).
import { Application, Text } from 'pixi.js';
import type { FrameTiming, RenderView } from '../types';

/** The world's background colour behind the ground. */
export const WORLD_BACKGROUND = 0x1e2a1c;

export class PixiView implements RenderView {
  private disposed = false;
  private readonly disposers = new Set<() => void>();
  constructor(readonly app: Application) {}

  get canvas(): HTMLCanvasElement {
    return this.app.canvas;
  }

  onFrame(onFrame: (timing: FrameTiming) => void): () => void {
    const ticker = this.app.ticker;
    const fn = () => onFrame({ deltaMs: ticker.deltaMS, elapsedMs: ticker.elapsedMS, fps: ticker.FPS });
    ticker.add(fn);
    return () => { if (!this.disposed) ticker.remove(fn); };
  }

  showFatal(message: string): void {
    this.app.stage.addChild(new Text({ text: message, style: { fill: '#ff8080', fontSize: 14, fontFamily: 'monospace' } })).position.set(8, 8);
  }

  onDispose(dispose: () => void): () => void {
    if (this.disposed) {
      dispose();
      return () => {};
    }
    this.disposers.add(dispose);
    return () => this.disposers.delete(dispose);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const dispose of this.disposers) dispose();
    this.disposers.clear();
    this.app.destroy({ removeView: true }, { children: true });
  }
}

/** Creates the page's Pixi view: a full-window canvas appended to the body. */
export async function createPixiView(): Promise<RenderView> {
  const app = new Application();
  // Always full resolution with smoothed edges: the graphics level (G, graphics.ts) lowers only the
  // ground and land, through LowResPass, so text, trains and figures stay sharp.
  await app.init({ resizeTo: window, background: WORLD_BACKGROUND, antialias: true, resolution: 1, autoDensity: true });
  document.body.appendChild(app.canvas);
  return new PixiView(app);
}

/** The Pixi Application behind a view made by `createPixiView`, for the client's Pixi scenes. */
export function pixiApp(view: RenderView): Application {
  if (!(view instanceof PixiView)) throw new Error('This scene draws with Pixi and needs a view from createPixiView');
  return view.app;
}
