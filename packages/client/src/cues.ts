// Readouts the view shows beside the horse, as pure functions of what the sim reports.
import type { BoardingCheck } from '@train-robber/sim';
import type { ObstacleKind } from './present/obstacle';
export { collisionNotice, GOOD_COLOUR, HIT_COLOUR, HIT_FLASH_SEC, landingCue, PERFECT_COLOUR, SCRAPE_FLASH_SEC } from './present/events';

/** The too fast / too slow / matched readout: the sim's verdict in range, the same reading by speed out of it. */
export function speedLabel(check: BoardingCheck, tolerance: number): { text: string; colour: number } {
  const d = check.speedDelta;
  const sign = `${d >= 0 ? '+' : ''}${d.toFixed(1)}`;
  const state = check.state !== 'too far' ? check.state : d > tolerance ? 'too fast' : d < -tolerance ? 'too slow' : 'eligible';
  if (state === 'eligible') return { text: `MATCHED ${sign}`, colour: 0x6bff8a };
  return { text: `${state.toUpperCase()} ${sign}`, colour: 0xff9f43 };
}

/** How long the landing banner shows above the player in seconds. */
export const LANDING_CUE_SEC = 1.6;

/**
 * Which train is which during a run (Devlin, switch-train playtests, 2026-10-12 and 13): the
 * train a commit or switch lands on flashes gold for SWITCH_FLASH_SEC, with no lasting highlight,
 * and the one Tab would switch to is outlined pale blue. The edge arrows use the same colours.
 */
export const COMMITTED_COLOUR = 0xffd34d, SWITCH_CANDIDATE_COLOUR = 0x9fe3ff;
export const SWITCH_FLASH_SEC = 1.2;

/** The trains to mark: the committed one, the one Tab would switch to, and seconds since the last commit or switch while its flash lasts. */
export interface TrainFocus {
  committed: string | null;
  candidate: string | null;
  switchAge: number | null;
}

/** On/off for a flash at `hz` blinks per second, `ageSec` after it started. */
export const flashOn = (ageSec: number, hz = 8): boolean => Math.floor(ageSec * hz) % 2 === 0;

/** A map id in words: `alpha-flats` -> `Alpha Flats`. */
export const mapTitle = (id: string): string => id.split(/[-_]/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ');

/** What a fatal hit reads as on the wanted poster ("crushed under a train", "rode into a rock"). */
export function deathCause(hit: { cause: 'boarding' | 'mount' | 'thrownOff' | 'fell' | 'collision' | 'shot'; against?: 'train' | 'obstacle'; kind?: 'crash' | 'scrape' }, obstacle: ObstacleKind = 'rock'): string {
  switch (hit.cause) {
    case 'boarding': return 'fell under the wheels jumping for a train';
    case 'mount': return 'fell jumping for the horse';
    case 'thrownOff': return 'thrown from a moving train by a guard';
    case 'fell': return 'fell from a moving train';
    case 'shot': return 'shot dead by a train guard';
    case 'collision': return hit.against === 'train' ? (hit.kind === 'scrape' ? 'dragged along a train' : 'crushed under a train') : `rode into a ${obstacle}`;
  }
}

/**
 * The HUD's day text: `day 2`, with a `life.days` life `day 2/3`, and with `life.trainsPerDay`
 * the train the rider is on or about to rob, `train 1/3`.
 */
export function dayLabel(life: { trainsPerDay: number; days: number }, p: { day: number; trainsToday: number }): string {
  const day = `day ${p.day}${life.days > 0 ? `/${life.days}` : ''}`;
  return life.trainsPerDay > 0 ? `${day} · train ${Math.min(p.trainsToday + 1, life.trainsPerDay)}/${life.trainsPerDay}` : day;
}

/** m:ss for the sun bar. */
const clockText = (sec: number) => { const s = Math.max(0, Math.ceil(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** A clock face reading for game minutes after midnight, to the nearest 5 minutes: `2:40 PM`. */
export function clockFace(minutes: number): string {
  const m = (Math.round(minutes / 5) * 5) % (24 * 60);
  const h = Math.floor(m / 60), mm = m % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/**
 * G8: the sun bar beside health, from the sim's day clock. By day it counts down to dusk; at dusk to
 * nightfall, with a warm wash rising to `DUSK_TINT`; at night it counts the grace to make camp (held
 * while a robbery is on) under a dark wash.
 */
export const DUSK_TINT = 0.35, NIGHT_TINT = 0.6;
export function sunView(
  clock: { phase: 'day' | 'dusk' | 'night'; toNightfallSec: number; graceLeftSec: number | null; daylight: number; minutes: number },
  duskSec: number, onRun: boolean,
): { phase: 'day' | 'dusk' | 'night'; share: number; text: string; tint: number; time: string } {
  const time = clockFace(clock.minutes);
  return { ...sunParts(clock, duskSec, onRun), time };
}

function sunParts(clock: { phase: 'day' | 'dusk' | 'night'; toNightfallSec: number; graceLeftSec: number | null; daylight: number }, duskSec: number, onRun: boolean): { phase: 'day' | 'dusk' | 'night'; share: number; text: string; tint: number } {
  const share = 1 - clock.daylight;
  if (clock.phase === 'day') return { phase: 'day', share, text: `${clockText(clock.toNightfallSec - duskSec)} to dusk`, tint: 0 };
  if (clock.phase === 'dusk') {
    const into = duskSec > 0 ? 1 - clock.toNightfallSec / duskSec : 1;
    return { phase: 'dusk', share, text: `dusk ${clockText(clock.toNightfallSec)}`, tint: DUSK_TINT * Math.max(0, Math.min(1, into)) };
  }
  return { phase: 'night', share: 0, text: onRun ? 'night: finish up' : `make camp ${clockText(clock.graceLeftSec ?? 0)}`, tint: NIGHT_TINT };
}
