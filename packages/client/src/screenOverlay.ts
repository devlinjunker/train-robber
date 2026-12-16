// Screen-space cues drawn over the world at a fixed size, whatever the zoom: the boarding meter
// and speed readout above the horse, and edge arrows with distances to trains and the next town.
import { Container, Graphics, Text } from 'pixi.js';
import type { BoardingCheck } from '@train-robber/sim';
import { drawCamp } from './camp';
import type { ApproachCue } from './approach';
import { COMMITTED_COLOUR, GOOD_COLOUR, landingCue, LANDING_CUE_SEC, speedLabel, SWITCH_CANDIDATE_COLOUR } from './cues';

/**
 * Meter size in screen pixels, the same at every zoom. It matches PR #6's widened top-down meter
 * (14 by 0.9 tiles at 24 px and zoom 1.75), which Devlin asked for after the M3 playtest, and
 * never takes more than 90% of a narrow screen.
 */
export const METER_W = 588, METER_H = 38;
const METER_ABOVE = 96;
const EDGE_MARGIN = 36;
/** Edge arrows for at most this many trains besides the committed one and the switch candidate: as many as a hand-made map runs. */
const MAX_ARROWS = 4;
/** The town arrow's colour, the same sand as the town rings. */
const TOWN_COLOUR = 0xe8d9a8;
/** Stretch sign names (G10a): the board's pale wood. */
const SIGN_COLOUR = 0xf6e7c1;

/** The next town along an open line: its screen position (the middle of its clearing) and how far it is. */
export interface TownPointer {
  name: string;
  sx: number;
  sy: number;
  distanceTiles: number;
}

export interface MeterView {
  position: number;
  perfect: [number, number];
  good: [number, number];
  sweeping: boolean;
  matched: boolean;
}

export interface TrainPointer {
  id: string;
  /** The train's name for its arrow label, or null when train names are hidden (`hud.showTrainNames`). */
  name: string | null;
  /** Screen position of the train's nearest car. */
  sx: number;
  sy: number;
  distanceTiles: number;
  /** The service it is on now, on maps with junctions when train names are shown: a train may change service at each one. */
  service?: string;
  committed: boolean;
  /** The train Tab would switch the run to. */
  candidate: boolean;
  /** A cash-out shut its doors: the label (with seconds until they reopen) and where it sits above the train. */
  shut?: { text: string; x: number; y: number };
}

/** The far-side distance cue, in screen pixels: horse to the nearest point on the car side, on the ground. */
export interface DistanceCue {
  from: { x: number; y: number };
  to: { x: number; y: number };
  distanceTiles: number;
}

export interface ScreenOverlayInput {
  width: number;
  height: number;
  /** The horse's screen position, or null when it is not drawn. */
  horse: { x: number; y: number } | null;
  meter: MeterView | null;
  check: BoardingCheck | null;
  toleranceTilesPerSec: number;
  showSpeed: boolean;
  trains: readonly TrainPointer[];
  /** Edge arrows for at most this many trains besides the committed one and the switch candidate (default MAX_ARROWS). */
  maxTrainArrows?: number;
  /** Stretch signs near the rider (G10a): the name over each sign on screen. */
  signs?: readonly { text: string; sx: number; sy: number; colour?: number }[];
  /** The next town, pointed at off screen and labelled on screen, or null. */
  town?: TownPointer | null;
  /** The player's screen position aboard (their head), or null while mounted. */
  player: { x: number; y: number } | null;
  /** The last landing and how long ago it was; the banner shows for LANDING_CUE_SEC. */
  landing: { result: 'perfect' | 'good'; ageSec: number } | null;
  /** Share of the good-landing stumble left, 1 to 0, or null when not stumbling. */
  stumble: number | null;
  distanceCue?: DistanceCue | null;
  /** Progress of the search in progress, 0 to 1, or null. */
  search: number | null;
  /** "LOST LOOT" rising over the rider after a good mount spilled loot: screen position, what was lost, age and lifetime. */
  lostLoot?: { x: number; y: number; detail: string; ageSec: number; sec: number; title?: string } | null;
  /**
   * Town law (Devlin, PR #92 round 2): out on the train in town with the law aboard, a warning over
   * the player and a bar draining to when the lawmen see you (`left` 1 to 0); `seen` once they have.
   */
  townSeen?: { left: number; seen: boolean } | null;
  /** The grace text ("OUT OF TIME: jump now! 2.1 s") over the mount meter while grace holds expiry, or null. */
  overtime?: string | null;
  /** The camp building up while C is held (progress below 1) or made (1): its screen spot on the ground, pixels per tile, and seconds for the fire's flicker. */
  camp?: { x: number; y: number; progress: number; scale: number; t: number } | null;
  /** Glows on the screen edge where a train is about to come into view (approach.ts). */
  approach?: readonly ApproachCue[];
  /** A clock in seconds, for the glow's pulse. */
  timeSec?: number;
  /** The glow's far and near looks (`trainApproach.edgeGlow.far` / `.near`). */
  approachStyle?: GlowStyle;
}

const style = (size: number, fill = 0xffffff) => ({ fill, fontSize: size, fontFamily: 'monospace', fontWeight: 'bold' as const, stroke: { color: 0x000000, width: 4 } });

export function createScreenOverlay(): { root: Container; update(input: ScreenOverlayInput): void } {
  const root = new Container();
  root.label = 'screen-overlay';
  const meter = new Graphics();
  const camp = new Graphics();
  const speed = new Text({ text: '', style: style(18) });
  speed.anchor.set(0.5, 0);
  const arrows = new Graphics();
  const approachGlow = new Graphics();
  const labels: Text[] = [];
  // The landing banner over the player: big green PERFECT or smaller amber GOOD, then the stumble bar.
  const banner = new Text({ text: '', style: style(40) });
  banner.anchor.set(0.5, 1);
  const bannerDetail = new Text({ text: '', style: style(16) });
  bannerDetail.anchor.set(0.5, 0);
  const stumbleBar = new Graphics();
  const cueLine = new Graphics();
  const cueLabel = new Text({ text: '', style: style(16) });
  cueLabel.anchor.set(0.5);
  const searchBar = new Graphics();
  const lost = new Text({ text: 'LOST LOOT', style: style(30, GOOD_COLOUR) });
  lost.anchor.set(0.5, 1);
  const lostDetail = new Text({ text: '', style: { ...style(17, GOOD_COLOUR), align: 'center' as const } });
  lostDetail.anchor.set(0.5, 0);
  const overtime = new Text({ text: '', style: style(22, 0xff3b30) });
  overtime.anchor.set(0.5, 1);
  const townSeen = new Text({ text: '', style: style(17, 0xffa040) });
  townSeen.anchor.set(0.5, 1);
  const townSeenBar = new Graphics();
  root.addChild(camp, approachGlow, cueLine, cueLabel, arrows, meter, speed, overtime, stumbleBar, searchBar, banner, bannerDetail, lost, lostDetail, townSeenBar, townSeen);

  return {
    root,
    update(input) {
      camp.clear();
      if (input.camp) drawCamp(camp, input.camp.x, input.camp.y, input.camp.progress, input.camp.scale, input.camp.t);
      drawDistanceCue(cueLine, cueLabel, input.distanceCue ?? null);
      drawApproachGlow(approachGlow, input.approach ?? [], input.width, input.height, input.timeSec ?? 0, input.approachStyle);
      meter.clear();
      speed.visible = false;
      overtime.visible = false;
      if (input.horse) {
        const w = Math.min(METER_W, input.width * 0.9);
        const x0 = input.horse.x - w / 2, y0 = input.horse.y - METER_ABOVE - METER_H;
        const m = input.meter;
        if (input.overtime) {
          // Just above the meter's frame, so it sits where you are already looking.
          overtime.text = input.overtime;
          overtime.position.set(input.horse.x, y0 - 12);
          overtime.visible = true;
        }
        if (m) {
          // Track, good zone, perfect zone, then the marker; dim while parked out of range.
          const a = m.sweeping ? 1 : 0.45;
          meter.roundRect(x0 - 4, y0 - 4, w + 8, METER_H + 8, 6).fill({ color: 0x000000, alpha: 0.55 * a });
          meter.rect(x0, y0, w, METER_H).fill({ color: 0x2a2a30, alpha: a });
          meter.rect(x0 + m.good[0] * w, y0, (m.good[1] - m.good[0]) * w, METER_H).fill({ color: 0xe8c872, alpha: a });
          meter.rect(x0 + m.perfect[0] * w, y0, (m.perfect[1] - m.perfect[0]) * w, METER_H).fill({ color: 0x6bff8a, alpha: a });
          // White marker on the slow, speed-matched sweep; orange on the fast one.
          meter.rect(x0 + m.position * w - 3, y0 - 8, 6, METER_H + 16).fill({ color: m.matched ? 0xffffff : 0xff9f43, alpha: a }).stroke({ width: 1.5, color: 0x000000, alpha: a });
          meter.rect(x0, y0, w, METER_H).stroke({ width: 2, color: 0xffffff, alpha: 0.7 * a });
        }
        if (input.showSpeed && input.check) {
          const l = speedLabel(input.check, input.toleranceTilesPerSec);
          speed.text = l.text;
          speed.style.fill = l.colour;
          speed.position.set(input.horse.x, (m ? y0 + METER_H + 10 : input.horse.y - METER_ABOVE));
          speed.visible = true;
        }
      }

      banner.visible = bannerDetail.visible = false;
      lost.visible = lostDetail.visible = false;
      const ll = input.lostLoot;
      if (ll && ll.ageSec < ll.sec) {
        // Rise from the rider's head and fade over the last third, like the landing banner.
        const t = ll.ageSec / ll.sec;
        lost.alpha = lostDetail.alpha = t < 2 / 3 ? 1 : 1 - (t - 2 / 3) * 3;
        lost.position.set(ll.x, ll.y - 28 - t * 30);
        lost.text = ll.title ?? 'LOST LOOT';
        lostDetail.text = ll.detail;
        lostDetail.position.set(ll.x, ll.y - 24 - t * 30);
        lost.visible = lostDetail.visible = true;
      }
      stumbleBar.clear();
      searchBar.clear();
      townSeenBar.clear();
      townSeen.visible = false;
      if (input.player) {
        const { x, y } = input.player;
        const ts = input.townSeen;
        if (ts) {
          // Above the search bar's place: the warning, and under it the time left before the law sees you.
          townSeen.text = ts.seen ? 'THE LAW SEES YOU' : 'OUT IN TOWN: GET INSIDE';
          townSeen.style.fill = ts.seen ? 0xff3b30 : 0xffa040;
          townSeen.position.set(x, y - 58);
          townSeen.visible = true;
          if (!ts.seen) {
            const w = 90, bx = x - w / 2, by = y - 54;
            townSeenBar.roundRect(bx - 3, by - 3, w + 6, 12, 4).fill({ color: 0x000000, alpha: 0.65 });
            townSeenBar.rect(bx, by, w * Math.max(0, Math.min(1, ts.left)), 6).fill(0xffa040);
          }
        }
        const l = input.landing;
        if (l && l.ageSec < LANDING_CUE_SEC) {
          const cue = landingCue(l.result);
          // Pop in over the first 0.15 s, rise a little, fade over the last third.
          const t = l.ageSec / LANDING_CUE_SEC;
          const pop = l.result === 'perfect' ? 1 + 0.6 * Math.max(0, 1 - l.ageSec / 0.15) : 1;
          const alpha = t < 2 / 3 ? 1 : 1 - (t - 2 / 3) * 3;
          banner.text = cue.title;
          banner.style.fill = cue.colour;
          banner.style.fontSize = cue.size;
          banner.scale.set(pop);
          banner.alpha = bannerDetail.alpha = alpha;
          banner.position.set(x, y - 64 - t * 24);
          bannerDetail.text = cue.detail;
          bannerDetail.style.fill = cue.colour;
          bannerDetail.position.set(x, y - 60 - t * 24);
          banner.visible = bannerDetail.visible = true;
        }
        if (input.stumble !== null) {
          // A shrinking amber bar over the player's head while the stumble lasts.
          const w = 70, bx = x - w / 2, by = y - 22;
          stumbleBar.roundRect(bx - 2, by - 2, w + 4, 10, 3).fill({ color: 0x000000, alpha: 0.6 });
          stumbleBar.rect(bx, by, w * input.stumble, 6).fill(0xffb02e);
        }
        if (input.search !== null) {
          // A filling white bar over the player's head while E is held on loot.
          const w = 90, bx = x - w / 2, by = y - 40;
          searchBar.roundRect(bx - 3, by - 3, w + 6, 14, 4).fill({ color: 0x000000, alpha: 0.65 });
          searchBar.rect(bx, by, w * input.search, 8).fill(0xffffff);
        }
      }

      // Edge arrows: a train whose nearest car is off screen gets an arrow on the edge toward it.
      arrows.clear();
      let used = 0;
      const cx = input.width / 2, cy = input.height / 2;
      // At most MAX_ARROWS (an open line runs many trains), nearest first; the committed train and the switch candidate always get one.
      const off = input.trains.filter((t) => !(t.sx >= 0 && t.sx <= input.width && t.sy >= 0 && t.sy <= input.height));
      const nearest = off.filter((t) => !t.committed && !t.candidate).sort((a, b) => a.distanceTiles - b.distanceTiles).slice(0, input.maxTrainArrows ?? MAX_ARROWS);
      const label = (): Text => {
        let l = labels[used];
        if (!l) { l = new Text({ text: '', style: style(14) }); l.anchor.set(0.5); labels.push(l); root.addChild(l); }
        l.visible = true;
        l.style.fontSize = 14;
        used++;
        return l;
      };
      // An arrow on the screen edge toward (sx, sy), with its label just inside it.
      const edgeArrow = (sx: number, sy: number, colour: number, text: string, textColour = colour, size = 1): void => {
        const dx = sx - cx, dy = sy - cy;
        const k = Math.min((cx - EDGE_MARGIN) / Math.abs(dx || 1e-9), (cy - EDGE_MARGIN) / Math.abs(dy || 1e-9));
        const ax = cx + dx * k, ay = cy + dy * k;
        const n = Math.hypot(dx, dy) || 1, ux = dx / n * size, uy = dy / n * size;
        arrows.poly([ax + ux * 18, ay + uy * 18, ax - uy * 12 - ux * 6, ay + ux * 12 - uy * 6, ax + uy * 12 - ux * 6, ay - ux * 12 - uy * 6])
          .fill(colour).stroke({ width: 2, color: 0x000000 });
        const l = label();
        l.text = text;
        l.style.fill = textColour;
        l.style.fontSize = size > 1 ? 18 : 14;
        l.position.set(ax - ux * 34, ay - uy * 26);
        keepOnScreen(l, input.width, input.height);
      };
      for (const t of off) {
        if (!t.committed && !t.candidate && !nearest.includes(t)) continue;
        const colour = t.committed ? COMMITTED_COLOUR : t.candidate ? SWITCH_CANDIDATE_COLOUR : 0xffffff;
        edgeArrow(t.sx, t.sy, colour, `${t.name ? `${t.name} ` : ''}${t.service ? `(${t.service}) ` : ''}${t.distanceTiles.toFixed(0)}t${t.shut ? `\n${t.shut.text}` : ''}`, t.shut ? SHUT_COLOUR : colour);
      }
      // Stretch and town-limits signs on screen: the name painted over the board.
      for (const sg of input.signs ?? []) {
        if (sg.sx < 0 || sg.sx > input.width || sg.sy < 0 || sg.sy > input.height) continue;
        const l = label();
        l.text = sg.text;
        l.style.fill = sg.colour ?? SIGN_COLOUR;
        l.style.fontSize = 14;
        l.position.set(sg.sx, sg.sy);
      }
      // The next town: a bigger arrow off screen, a label over its clearing on screen. Its distance
      // counts down as you ride toward it.
      const town = input.town;
      if (town) {
        const text = `${town.name} ${town.distanceTiles.toFixed(0)}t`;
        const inside = town.sx >= 0 && town.sx <= input.width && town.sy >= 0 && town.sy <= input.height;
        if (inside) {
          const l = label();
          l.text = text;
          l.style.fill = TOWN_COLOUR;
          l.style.fontSize = 18;
          l.position.set(town.sx, town.sy - 40);
          keepOnScreen(l, input.width, input.height);
        } else {
          edgeArrow(town.sx, town.sy, TOWN_COLOUR, text, TOWN_COLOUR, 1.4);
        }
      }
      // Above a shut train on screen: how long until its doors reopen.
      for (const t of input.trains) {
        if (!t.shut) continue;
        const inside = t.sx >= 0 && t.sx <= input.width && t.sy >= 0 && t.sy <= input.height;
        if (!inside) continue;
        const l = label();
        l.text = t.shut.text;
        l.style.fill = SHUT_COLOUR;
        l.position.set(t.shut.x, t.shut.y);
        keepOnScreen(l, input.width, input.height);
      }
      for (let i = used; i < labels.length; i++) labels[i]!.visible = false;
    },
  };
}

const CUE_COLOUR = 0xffffff;
/** One look of the approach glow: size (1 = about 200 px along the edge, 40 deep), opacity and pulses per second. */
export interface GlowLook { scale: number; opacity: number; pulseHz: number }
/** The glow's look far out (where it starts) and at the screen edge; it blends between them. */
export interface GlowStyle { far: GlowLook; near: GlowLook }
const DEFAULT_GLOW: GlowStyle = { far: { scale: 0.6, opacity: 0.45, pulseHz: 1.6 }, near: { scale: 1, opacity: 1, pulseHz: 1.6 } };

/**
 * The approach glow: engine-lamp orange over a dark shadow, so it reads on pale sand and dark
 * ground alike, pulsing like an engine's chuff.
 */
const APPROACH_COLOUR = 0xff8a1e, APPROACH_SPAN = 200, APPROACH_DEPTH = 40;

/**
 * A glow hugging the screen edge where a train is about to come in: a dark shadow, stacked orange
 * half-ellipses brighter toward the edge, and a bright bar on the edge itself. It grows and brightens
 * as the train nears.
 */
export function drawApproachGlow(g: Graphics, cues: readonly ApproachCue[], w: number, h: number, timeSec: number, style: GlowStyle = DEFAULT_GLOW): void {
  g.clear();
  const wave = (hz: number) => hz > 0 ? 0.7 + 0.3 * Math.sin(timeSec * Math.PI * 2 * hz) : 1;
  for (const c of cues) {
    // Blend the far look into the near one as the train closes in (0 at startTiles, 1 at the edge).
    const s = Math.max(0, Math.min(1, c.strength)), mix = (f: number, n: number) => f + (n - f) * s;
    const scale = mix(style.far.scale, style.near.scale), o = mix(style.far.opacity, style.near.opacity);
    // Each look pulses at its own rate with a steady phase; the two waves blend like the rest.
    const pulse = mix(wave(style.far.pulseHz), wave(style.near.pulseHz));
    const a = (x: number) => Math.min(1, x * o * pulse);
    // Which edge: the one the point sits on (a corner counts as a side edge).
    const vertical = c.x <= 0 || c.x >= w;
    const span = APPROACH_SPAN * scale, depth = APPROACH_DEPTH * scale;
    const ell = (k: number) => g.ellipse(c.x, c.y, vertical ? depth * k : span * k, vertical ? span * k : depth * k);
    ell(1.15).fill({ color: 0x000000, alpha: Math.min(1, 0.3 * o) });
    for (let i = 3; i >= 1; i--) ell(i / 3).fill({ color: APPROACH_COLOUR, alpha: a(0.32) });
    const bar = 7 * Math.max(0.5, scale), half = span * 0.6;
    if (vertical) g.rect(c.x <= 0 ? 0 : w - bar, c.y - half, bar, half * 2);
    else g.rect(c.x - half, c.y <= 0 ? 0 : h - bar, half * 2, bar);
    g.fill({ color: 0xffd27a, alpha: a(1) });
  }
}

/** Slide a centred label back inside the screen, with a small margin. */
function keepOnScreen(label: Text, w: number, h: number): void {
  const hw = label.width / 2 + 4, hh = label.height / 2 + 4;
  label.position.set(Math.min(w - hw, Math.max(hw, label.x)), Math.min(h - hh, Math.max(hh, label.y)));
}
/** Labels on a train a cash-out shut. */
const SHUT_COLOUR = 0xff8a6a;

/**
 * A line on the ground from the horse to the side of the car, drawn over the car so it shows on
 * the far side, with a tick on the car side and the gap in tiles beside the line.
 */
function drawDistanceCue(g: Graphics, label: Text, cue: DistanceCue | null): void {
  g.clear();
  label.visible = false;
  if (!cue) return;
  const { from, to } = cue;
  const dx = to.x - from.x, dy = to.y - from.y, n = Math.hypot(dx, dy) || 1;
  const px = -dy / n, py = dx / n;
  g.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({ width: 6, color: 0x000000, alpha: 0.5 })
    .moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({ width: 2.5, color: CUE_COLOUR, alpha: 0.85 });
  g.moveTo(to.x - px * 10, to.y - py * 10).lineTo(to.x + px * 10, to.y + py * 10).stroke({ width: 6, color: 0x000000, alpha: 0.6 })
    .moveTo(to.x - px * 10, to.y - py * 10).lineTo(to.x + px * 10, to.y + py * 10).stroke({ width: 3, color: CUE_COLOUR });
  label.text = `${cue.distanceTiles.toFixed(1)} tiles`;
  label.style.fill = CUE_COLOUR;
  // Beside the middle of the line, toward the bottom of the screen, clear of the line itself.
  const side = py < 0 ? -1 : 1, gap = Math.abs(px) * label.width / 2 + Math.abs(py) * label.height / 2 + 8;
  label.position.set((from.x + to.x) / 2 + px * gap * side, (from.y + to.y) / 2 + py * gap * side);
  label.visible = true;
}
