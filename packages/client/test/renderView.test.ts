import { describe, expect, it } from 'vitest';
import type { Application } from 'pixi.js';
import { PixiView, pixiApp } from '../src/render/pixi/view';
import type { FrameTiming, RenderView } from '../src/render/types';

/** Just enough of a Pixi Application to drive the view without WebGL. */
function fakeApp() {
  const fns: (() => void)[] = [];
  const destroyed: unknown[][] = [];
  const canvas = {} as HTMLCanvasElement;
  const ticker = {
    deltaMS: 16.6, elapsedMS: 17.2, FPS: 58,
    add: (fn: () => void) => { fns.push(fn); },
    remove: (fn: () => void) => { const i = fns.indexOf(fn); if (i >= 0) fns.splice(i, 1); },
  };
  const app = { canvas, ticker, destroy: (...args: unknown[]) => { destroyed.push(args); } };
  return { app: app as unknown as Application, canvas, tick: () => [...fns].forEach((f) => f()), fns, destroyed, ticker };
}

describe('PixiView (the render view the host holds)', () => {
  it('reports the ticker timing to each frame listener, in order, until unsubscribed', () => {
    const f = fakeApp();
    const view = new PixiView(f.app);
    expect(view.canvas).toBe(f.canvas);
    const seen: string[] = [];
    let last: FrameTiming | null = null;
    const offA = view.onFrame((t) => { seen.push('a'); last = t; });
    view.onFrame(() => seen.push('b'));
    f.tick();
    expect(seen).toEqual(['a', 'b']);
    expect(last).toEqual({ deltaMs: 16.6, elapsedMs: 17.2, fps: 58 });
    offA();
    f.tick();
    expect(seen).toEqual(['a', 'b', 'b']);
  });

  it('disposes once: destroys the app with its canvas and children', () => {
    const f = fakeApp();
    const view = new PixiView(f.app);
    const off = view.onFrame(() => {});
    let cleaned = 0;
    view.onDispose(() => { cleaned++; });
    view.dispose();
    view.dispose();
    expect(f.destroyed).toEqual([[{ removeView: true }, { children: true }]]);
    expect(cleaned).toBe(1);
    // Unsubscribing after dispose does not touch the destroyed ticker.
    expect(() => off()).not.toThrow();
  });

  it('hands the Application only to Pixi code, and refuses a view from another renderer', () => {
    const f = fakeApp();
    expect(pixiApp(new PixiView(f.app))).toBe(f.app);
    const other: RenderView = { onFrame: () => () => {}, onDispose: () => () => {}, showFatal: () => {}, dispose: () => {} };
    expect(() => pixiApp(other)).toThrow(/createPixiView/);
  });
});
