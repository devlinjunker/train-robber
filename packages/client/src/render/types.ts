// The renderer boundary: what the host app and the game client may know about whatever draws the
// game. Nothing here names Pixi (or Three) types, and depcruise keeps it that way
// (docs/architecture/renderer-decoupling-audit.md). Step 1 covers the drawing surface and its
// display loop; the frame and camera types join it in later steps.

/** One displayed frame's timing, from the renderer's display loop. */
export interface FrameTiming {
  /** Milliseconds since the last frame, as the display loop reports it for animation (Pixi's `deltaMS`). */
  deltaMs: number;
  /** Milliseconds since the last frame, uncapped, for frame-time stats (Pixi's `elapsedMS`). */
  elapsedMs: number;
  /** The display loop's current frames per second. */
  fps: number;
}

/**
 * The drawing surface and its display loop, as the host holds it. The renderer implementation
 * creates one per page (`createPixiView`); the game client, the replay viewer or the `?car=` scene
 * then draws on it. The host runs its fixed-step sim loop from `onFrame`, so the sim's clock never
 * depends on a renderer type.
 */
export interface RenderView {
  /** Calls `onFrame` once per displayed frame, in the order added, until the returned function is called. */
  onFrame(onFrame: (timing: FrameTiming) => void): () => void;
  /** An error over the canvas, for a setup or map that failed to load. */
  showFatal(message: string): void;
  /** Stops the display loop, removes the canvas and frees what the renderer holds. Safe to call twice. */
  dispose(): void;
}
