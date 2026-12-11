// Warning that a train is about to come into view (Devlin, 2026-12-11: on the open line trains
// "just appear"). Each frame the client hands over every train's car ends in screen pixels; a train
// off screen and closing on the view's edge gets a rumble that grows as it nears, one distant
// whistle when it is close, and a soft glow on the edge where it will come in. Pure apart from the
// state it keeps per train, so it is tested without a canvas or Web Audio.

/** `trainApproach` in game.json: see its doc comments in schema.ts. */
export interface ApproachConfig {
  sound: boolean;
  volume: number;
  triggerTiles: number;
  whistle: boolean;
  whistleTiles: number;
  edgeGlow: boolean;
  holdSec: number;
}

/** One train's car ends on screen this frame. */
export interface ApproachTrain {
  id: string;
  points: readonly { x: number; y: number }[];
}

/** The glow on the screen edge where a train is about to come in. */
export interface ApproachCue {
  id: string;
  /** The point on the screen edge nearest the train. */
  x: number;
  y: number;
  /** 0 (just in range) to 1 (at the edge). */
  strength: number;
}

export interface ApproachFrame {
  /** Glows to draw (empty when `edgeGlow` is off). */
  cues: ApproachCue[];
  /** The rumble's level (0 to `volume`) and pan (-1 left to 1 right). */
  rumble: { level: number; pan: number };
  /** Trains to whistle for this frame, with their pan. */
  whistles: { id: string; pan: number }[];
}

interface TrainMemo {
  outside: number;
  closing: boolean;
  whistled: boolean;
  /** When a closing train came on screen, in seconds, for the hold; null otherwise. */
  enteredAt: number | null;
}

/** A change in distance smaller than this per frame, in tiles, keeps the last closing/leaving call. */
const CLOSING_EPS_TILES = 0.005;

/** Tiles from a screen point to the screen rectangle (0 when on screen). */
export function tilesOutside(p: { x: number; y: number }, w: number, h: number, pxPerTile: number): number {
  const dx = Math.max(0, -p.x, p.x - w), dy = Math.max(0, -p.y, p.y - h);
  return Math.hypot(dx, dy) / Math.max(1e-6, pxPerTile);
}

export class ApproachTracker {
  private memo = new Map<string, TrainMemo>();

  constructor(private cfg: ApproachConfig) {}

  /**
   * One frame: `w` by `h` screen pixels, `pxPerTile` the screen size of a tile at the view's centre,
   * `nowSec` a clock in seconds.
   */
  update(trains: readonly ApproachTrain[], w: number, h: number, pxPerTile: number, nowSec: number): ApproachFrame {
    const cfg = this.cfg;
    const out: ApproachFrame = { cues: [], rumble: { level: 0, pan: 0 }, whistles: [] };
    const seen = new Set<string>();
    const pan = (x: number) => Math.max(-1, Math.min(1, (x - w / 2) / (w / 2))) * 0.8;
    for (const t of trains) {
      if (!t.points.length) continue;
      seen.add(t.id);
      let outside = Infinity, near = t.points[0]!;
      for (const p of t.points) {
        const d = tilesOutside(p, w, h, pxPerTile);
        if (d < outside) { outside = d; near = p; }
      }
      const m = this.memo.get(t.id);
      if (!m) {
        // First sight: no direction yet, so no warning on this frame.
        this.memo.set(t.id, { outside, closing: false, whistled: outside <= cfg.whistleTiles, enteredAt: null });
        continue;
      }
      const delta = outside - m.outside;
      if (outside > 0) {
        if (delta < -CLOSING_EPS_TILES) m.closing = true;
        else if (delta > CLOSING_EPS_TILES) m.closing = false;
      }
      if (outside > 0) m.enteredAt = null;
      else if (m.outside > 0 && m.closing) m.enteredAt = nowSec;
      if (outside > cfg.triggerTiles) m.whistled = false;
      m.outside = outside;

      let strength = 0;
      if (outside > 0 && m.closing && outside < cfg.triggerTiles) strength = 1 - outside / cfg.triggerTiles;
      else if (outside === 0 && m.enteredAt !== null && cfg.holdSec > 0) strength = Math.max(0, 1 - (nowSec - m.enteredAt) / cfg.holdSec);
      if (strength <= 0) continue;
      const edge = { x: Math.min(w, Math.max(0, near.x)), y: Math.min(h, Math.max(0, near.y)) };
      if (cfg.edgeGlow && outside > 0) out.cues.push({ id: t.id, ...edge, strength });
      const level = cfg.sound ? cfg.volume * strength : 0;
      if (level > out.rumble.level) out.rumble = { level, pan: pan(edge.x) };
      if (cfg.sound && cfg.whistle && !m.whistled && outside > 0 && m.closing && outside <= cfg.whistleTiles) {
        m.whistled = true;
        out.whistles.push({ id: t.id, pan: pan(edge.x) });
      }
    }
    for (const id of [...this.memo.keys()]) if (!seen.has(id)) this.memo.delete(id);
    return out;
  }
}
