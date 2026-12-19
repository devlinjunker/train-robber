// dev-only: dev flag the Playtests run tracker.
// Turns the sim's event stream into one summary record per run, for the Playtests page.
// Pure: the host supplies wall-clock times and decides where records are stored.
import type { Experiment } from '@train-robber/config';
import type { BoardingResult, RunPhase, SimEvent } from '@train-robber/sim';

/** How a run ended. `retry` is a quick retry; `abandoned` means the page closed mid-run. */
export type TrackedOutcome = 'extracted' | 'died' | 'cancelled' | 'expired' | 'cashedOut' | 'caught' | 'retry' | 'abandoned';

/** What the session knows about itself, copied into every run it plays. */
export interface SessionMeta {
  session: string;
  tester: string;
  gameVersion: string;
  configHash: string;
  preset: string;
  variants: Record<string, string>;
  /** `?set=` values, as a partial config tree; missing on records from before them. */
  overrides?: Record<string, unknown>;
  seed: string;
  mapId: string;
  url: string;
  tickRateHz: number;
  /** The experiment and setup the Play link tagged this session with (`?exp=&setup=`); missing when untagged. */
  exp?: string;
  setup?: string;
  /** The pull request whose link the session came from (`?pr=`). */
  pr?: number;
  /** Only in exported JSON: the tester left this run out of the results. */
  excluded?: boolean;
  /**
   * A copy of the experiment when it is a tester's own (not in the repo), so runs imported on
   * someone else's page bring their experiment card with them.
   */
  experiment?: Experiment;
  /** The save the session played on (phase 2 M5): runs with the same id carry wanted level and bank from one to the next. Missing on older records. */
  saveId?: string;
}

export interface RunNote { t: number; text: string }

export interface RunRecord extends SessionMeta {
  /** `<session>#<runNumber>`. */
  id: string;
  runNumber: number;
  trainId: string;
  /** Sim tick of the commit, where the replay viewer opens the run. Missing on records from before it. */
  startTick?: number;
  startedAt: string;
  endedAt: string;
  outcome: TrackedOutcome;
  durationTicks: number;
  durationSec: number;
  boardingAttempts: number;
  boarding: Record<BoardingResult, number>;
  /** Furthest phase the run reached before it ended. */
  furthestPhase: RunPhase;
  damageTaken: number;
  /** Seconds from commit to landing aboard; null when the run never got aboard. Same measure as `tools report`. */
  commitToAboardSec: number | null;
  /** Refused commands by `command: reason`, e.g. `jump: too far`. */
  rejections: Record<string, number>;
  notes: RunNote[];
  /** Countdown seconds left when the run ended (kept on cancels, U6); null with the countdown off, missing on older records. */
  countdownLeftSec?: number | null;
  /** Heat when the run ended; missing on older records. */
  heatAtEnd?: number;
  /** The run end's heat roll for +wanted (M6b): the chance (0 to 1) and whether it hit; null when the outcome does not roll, missing on older records. */
  heatRoll?: { chance: number; hit: boolean; skipped?: true } | null;
  /** Dollar value and count of the loot carried when the run ended (picked up minus dropped); missing on records from before loot. */
  lootValue?: number;
  lootItems?: number;
  /** Loot value banked by an extraction (after any spill); 0 for other outcomes, missing on records from before extraction. */
  cashOut?: number;
  /**
   * Stakes PR (`bank.atCamp`): the loot value the run put in the saddlebag (wanted bonus included)
   * instead of banking it, and what became of it: banked at `bankedAt` (camp or a town id), or lost
   * when you died first. Missing on older records and on runs that stashed nothing.
   */
  stashed?: number;
  stashFate?: 'banked' | 'lost';
  bankedAt?: string;
  /** Whistles and mount jumps made; missing on records from before extraction. */
  whistles?: number;
  mountAttempts?: number;
  /** Mount jumps by meter result; missing on records from before issue #79. */
  mounts?: Record<BoardingResult, number>;
  /** Dollar value and count of the loot still in the train when the run ended; missing on records from before M6a. */
  lootLeftValue?: number;
  lootLeftItems?: number;
  /** Loot value lost on the way (thrown off, falls, mount spills); missing on records from before M5. */
  lootLost?: number;
  /** Times a guard spotted the player and times a guard threw them off; missing on records from before guard rounds (PR #51). */
  spotted?: number;
  thrownOff?: number;
  /** The wanted level the run was played at; missing on records from before M5. */
  wantedLevel?: number;
  /** The day (per-day health, from 1 each page load) the run started on; missing on older records. */
  day?: number;
  /** The saved wanted level, bank and lifetime earned after the outcome (PersistentChanged). */
  wantedAfter?: number;
  bankAfter?: number;
  lifetimeAfter?: number;
  /** A `wanted.forceLevel` run (practice): nothing was saved. */
  practice?: boolean;
  /** The run this one picked up after an in-place cancel (Esc on the horse, then recommitting to the same train): its record id. */
  resumedFrom?: string;
  /**
   * The outlaw whose life the run was played in (roguelite life), added by the host: the life's id
   * and name, its score after the run, and how the life ended if this run ended it. Missing on older records.
   */
  life?: { id: string; name: string; score: number; ended?: 'died' | 'rodeOff' };
  /**
   * The combat test, on runs with any gunfire: shots you fired, how many hit a guard, guards you
   * knocked out, shots guards fired at you and how many hit you. Missing on runs with none.
   */
  combat?: CombatStats;
}

export interface CombatStats { shots: number; hits: number; downed: number; shotAt: number; hitsTaken: number }

const PHASE_ORDER: readonly RunPhase[] = ['idle', 'approach', 'boarding', 'aboard', 'extracting', 'ended'];

interface Open { stashed: number; runNumber: number; trainId: string; startTick: number; startedAt: string; boarding: Record<BoardingResult, number>; furthest: RunPhase; damage: number; aboardTick: number | null; rejections: Record<string, number>; notes: RunNote[]; countdownLeftSec: number | null; heat: number; lootValue: number; lootItems: number; cashOut: number; whistles: number; mounts: Record<BoardingResult, number>; lootLost: number; spotted: number; thrownOff: number; wantedLevel: number; heatRoll?: { chance: number; hit: boolean; skipped?: true } | null; day?: number; practice: boolean; resumedFrom?: string; lootLeftValue?: number; lootLeftItems?: number; combat?: CombatStats }

export interface RunTracker {
  /**
   * Feed every step's events; `now` is the host's wall clock as ISO. Returns records to store:
   * each run that ended, and a provisional `abandoned` record for each run that started, so a
   * run cut short by a closed tab still shows up even if the page had no time to save it.
   */
  events(events: readonly SimEvent[], now: string): RunRecord[];
  /**
   * Attach a note to the run in progress, or else to the last finished run. Returns the record to
   * store again: the run in progress as a provisional `abandoned` record up to `tick` (so the note
   * survives a closed tab), or the finished run with the note added; null if there is no run yet.
   */
  note(tick: number, text: string, now: string): RunRecord | null;
  /** The page is closing: the run in progress, if any, ends as abandoned. */
  abandon(tick: number, now: string): RunRecord | null;
}

export function createRunTracker(meta: SessionMeta): RunTracker {
  let open: Open | null = null;
  let last: RunRecord | null = null;
  // The last run cancelled on each train, which a resumed commit to that train picks up.
  const cancelledOn = new Map<string, string>();
  // Runs whose stash is still riding in the saddlebag, latest record by id: banking or dying settles them.
  const unsettled = new Map<string, RunRecord>();
  const settle = (fate: 'banked' | 'lost', place: string | undefined, ended: RunRecord[]) => {
    for (const rec of unsettled.values()) {
      const next: RunRecord = { ...rec, stashFate: fate, ...(place ? { bankedAt: place } : {}) };
      if (last?.id === rec.id) last = next;
      ended.push(next);
    }
    unsettled.clear();
  };

  const build = (o: Open, outcome: TrackedOutcome, durationTicks: number, now: string): RunRecord => ({
    ...meta, id: `${meta.session}#${o.runNumber}`, runNumber: o.runNumber, trainId: o.trainId, startTick: o.startTick, startedAt: o.startedAt, endedAt: now,
    outcome, durationTicks, durationSec: Math.round((durationTicks / meta.tickRateHz) * 10) / 10,
    boardingAttempts: o.boarding.perfect + o.boarding.good + o.boarding.fail, boarding: { ...o.boarding },
    furthestPhase: o.furthest, damageTaken: o.damage,
    commitToAboardSec: o.aboardTick === null ? null : Math.round(((o.aboardTick - o.startTick) / meta.tickRateHz) * 10) / 10,
    rejections: { ...o.rejections }, notes: [...o.notes], countdownLeftSec: o.countdownLeftSec, heatAtEnd: o.heat, ...(o.heatRoll !== undefined ? { heatRoll: o.heatRoll } : {}),
    lootValue: o.lootValue, lootItems: o.lootItems, cashOut: o.cashOut, ...(o.stashed > 0 ? { stashed: o.stashed } : {}), whistles: o.whistles, mountAttempts: o.mounts.perfect + o.mounts.good + o.mounts.fail, mounts: { ...o.mounts },
    ...(o.lootLeftValue === undefined ? {} : { lootLeftValue: o.lootLeftValue, lootLeftItems: o.lootLeftItems }),
    lootLost: o.lootLost, spotted: o.spotted, thrownOff: o.thrownOff, wantedLevel: o.wantedLevel, ...(o.combat ? { combat: { ...o.combat } } : {}), ...(o.day !== undefined ? { day: o.day } : {}), practice: o.practice, ...(o.resumedFrom ? { resumedFrom: o.resumedFrom } : {}),
  });
  const close = (o: Open, outcome: TrackedOutcome, durationTicks: number, now: string): RunRecord => {
    const rec = build(o, outcome, durationTicks, now);
    open = null;
    last = rec;
    return rec;
  };

  return {
    events(events, now) {
      const ended: RunRecord[] = [];
      for (const ev of events) {
        // PersistentChanged follows its RunEnded: add the saved state to the run just closed and store it again.
        if (ev.type === 'PersistentChanged') {
          if (last && !open && last.wantedAfter === undefined) {
            last = { ...last, wantedAfter: ev.after.wantedLevel, bankAfter: ev.after.bank, lifetimeAfter: ev.after.lifetimeEarned, practice: last.practice || !!ev.practice };
            if (unsettled.has(last.id)) unsettled.set(last.id, last);
            ended.push(last);
          }
          continue;
        }
        // The saddlebag banked at a place, or was lost with you: mark every run it held.
        if (ev.type === 'LootBanked') { settle('banked', ev.place, ended); continue; }
        if (ev.type === 'SaddlebagLost' && ev.cause === 'died') { settle('lost', undefined, ended); continue; }
        if (ev.type === 'RunStarted') {
          open = { stashed: 0, runNumber: ev.runNumber, trainId: ev.trainId, startTick: ev.tick, startedAt: now, boarding: { perfect: 0, good: 0, fail: 0 }, furthest: 'approach', damage: 0, aboardTick: null, rejections: {}, notes: [], countdownLeftSec: ev.countdownSec, heat: 0, lootValue: 0, lootItems: 0, cashOut: 0, whistles: 0, mounts: { perfect: 0, good: 0, fail: 0 }, lootLost: 0, spotted: 0, thrownOff: 0, wantedLevel: ev.wantedLevel ?? 0, ...(ev.day !== undefined ? { day: ev.day } : {}), practice: !!ev.practice,
            ...(ev.resumed && cancelledOn.has(ev.trainId) ? { resumedFrom: cancelledOn.get(ev.trainId)! } : {}) };
          ended.push(build(open, 'abandoned', 0, now));
        } else if (!open) continue;
        else if (ev.type === 'RunPhaseChanged') {
          if (ev.to !== 'ended' && PHASE_ORDER.indexOf(ev.to) > PHASE_ORDER.indexOf(open.furthest)) open.furthest = ev.to;
          if (ev.to === 'aboard') open.aboardTick ??= ev.tick;
        } else if (ev.type === 'BoardingAttempt') open.boarding[ev.result]++;
        else if (ev.type === 'DamageDealt') {
          open.damage += ev.amount;
          if (ev.cause === 'shot') (open.combat ??= { shots: 0, hits: 0, downed: 0, shotAt: 0, hitsTaken: 0 }).hitsTaken++;
        }
        else if (ev.type === 'CommandRejected') { const k = `${ev.command}: ${ev.reason}`; open.rejections[k] = (open.rejections[k] ?? 0) + 1; }
        else if (ev.type === 'HeatChanged') open.heat = ev.heat;
        else if (ev.type === 'LootPickedUp') { open.lootValue += ev.value; open.lootItems++; }
        else if (ev.type === 'LootDropped') { open.lootValue -= ev.value; open.lootItems--; }
        else if (ev.type === 'LootSpilled') { open.lootValue -= ev.value; open.lootItems -= ev.items.length; open.lootLost += ev.value; }
        // Thrown off or a fall: the items are gone (M5 wires these into the run's loot).
        else if (ev.type === 'LootLost') { open.lootValue -= ev.value; open.lootItems--; open.lootLost += ev.value; }
        else if (ev.type === 'HorseWhistled' || ev.type === 'HorseSideChanged') open.whistles++;
        else if (ev.type === 'MountAttempt') open.mounts[ev.result]++;
        else if (ev.type === 'PlayerSpotted') open.spotted++;
        else if (ev.type === 'ThrownOff') open.thrownOff++;
        else if (ev.type === 'ShotFired' || ev.type === 'GuardHit' || ev.type === 'GuardDowned') {
          const c = (open.combat ??= { shots: 0, hits: 0, downed: 0, shotAt: 0, hitsTaken: 0 });
          if (ev.type === 'ShotFired') { if (ev.guard !== undefined) c.shotAt++; else c.shots++; }
          else if (ev.type === 'GuardHit') c.hits++;
          else c.downed++;
        }
        else if (ev.type === 'RunEnded') {
          open.countdownLeftSec = ev.countdownLeftSec; open.heat = ev.heat; open.cashOut = ev.cashOut; open.stashed = ev.stashed ?? 0;
          if (ev.heatRoll !== undefined) open.heatRoll = ev.heatRoll ? { chance: ev.heatRoll.chance, hit: ev.heatRoll.hit, ...(ev.heatRoll.skipped ? { skipped: true as const } : {}) } : null;
          if (ev.lootLeftValue !== undefined) { open.lootLeftValue = ev.lootLeftValue; open.lootLeftItems = ev.lootLeftItems; }
          const rec = close(open, ev.retry ? 'retry' : ev.outcome, ev.durationTicks, now);
          if (rec.stashed) unsettled.set(rec.id, rec);
          if (ev.outcome === 'cancelled' && !ev.retry) cancelledOn.set(rec.trainId, rec.id); else cancelledOn.delete(rec.trainId);
          ended.push(rec);
        }
      }
      return ended;
    },
    note(tick, text, now) {
      if (open) { open.notes.push({ t: tick, text }); return build(open, 'abandoned', tick - open.startTick, now); }
      if (!last) return null;
      last = { ...last, notes: [...last.notes, { t: tick, text }] };
      if (unsettled.has(last.id)) unsettled.set(last.id, last);
      return last;
    },
    abandon(tick, now) {
      return open ? close(open, 'abandoned', tick - open.startTick, now) : null;
    },
  };
}
