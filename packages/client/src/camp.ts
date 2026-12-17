// Making camp (Devlin, PR #74 review, 2026-11-13): the camp builds up beside the horse while C is
// held (bedroll, fire ring, firewood, tent, then the fire catches), stays while you are camped, and
// once camp is made the sun runs through dusk and night to the next dawn as a short time-lapse.
import { DUSK_TINT, NIGHT_TINT, clockFace } from './cues';

/** The parts of a camp, in the order they appear while the hold builds up. */
export const CAMP_PARTS = ['bedroll', 'stones', 'firewood', 'tent', 'fire'] as const;
export type CampPart = (typeof CAMP_PARTS)[number];

/** Which parts show at hold `progress` (0 to 1): each appears at its share of the hold, the fire only when camp is made. */
export function campParts(progress: number): CampPart[] {
  const p = Math.max(0, Math.min(1, progress));
  if (p >= 1) return [...CAMP_PARTS];
  const n = CAMP_PARTS.length - 1;
  return CAMP_PARTS.slice(0, n).filter((_, i) => p >= (i + 0.5) / (n + 0.5));
}

/**
 * The time-lapse after making camp, `u` from 0 to 1: dusk from the time camp was made to
 * nightfall, night through to the next dawn, then the dark lifts. The sun box shows the clock
 * running; `tint` drives the screen wash as the day clock's own phases do.
 */
export function timelapseView(fromMinutes: number, dawnHour: number, nightfallHour: number, u: number):
  { phase: 'day' | 'dusk' | 'night'; share: number; text: string; tint: number; time: string } {
  const nightfall = nightfallHour * 60, dawn = (dawnHour + 24) * 60;
  const from = Math.min(fromMinutes, nightfall);
  const k = Math.max(0, Math.min(1, u));
  if (k < 0.3) {
    const a = k / 0.3;
    return { phase: 'dusk', share: 0, text: 'making camp', tint: DUSK_TINT * a, time: clockFace(from + (nightfall - from) * a) };
  }
  if (k < 0.75) {
    const a = (k - 0.3) / 0.45;
    return { phase: 'night', share: 0, text: 'night passes', tint: NIGHT_TINT, time: clockFace(nightfall + (dawn - nightfall) * a) };
  }
  const a = (k - 0.75) / 0.25;
  return { phase: 'day', share: 1, text: 'dawn', tint: NIGHT_TINT * (1 - a), time: clockFace(dawn) };
}
