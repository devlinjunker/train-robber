import { describe, expect, it } from 'vitest';
import type { SimEvent } from '@train-robber/sim';
import { presentationEvents } from '../src/present/events';

const context = {
  autoSwitch: true,
  fallAlert: true,
  collision: { obstacle: 'rock' as const, onLedge: false },
  itemName: (id: string) => id,
  townName: (id: string) => id,
  placeName: (id: string) => id,
  clockTo: null,
  guardCatch: 'thrown-off' as const,
  onRoof: false,
  spillShare: 0.5,
  thrownOffLootShare: 0.5,
  fellLootShare: 0.5,
  lostOnThrow: [] as string[],
  roofFallAlert: { enabled: false, landedCar: false },
  nowMs: 1000,
  lastClockTo: null,
  wantedOnExpiry: 0,
  recentSpill: null,
  cashOut: { closeDoors: false, doorsReopenSec: 0 },
  caughtTook: null,
  day: { endCause: 'died' as const, campNight: null, lost: [], campHeals: true, totalDays: 0 },
};

describe('presentation events', () => {
  it('keeps boarding notices and landing flashes aligned', () => {
    const event: SimEvent = { type: 'BoardingAttempt', tick: 1, player: 1, result: 'perfect', attempt: 2, meter: 0.5 };
    expect(presentationEvents(event, context)).toEqual([
      { type: 'flash', target: 'landing', result: 'perfect' },
      { type: 'notice', text: 'jump 2: PERFECT LANDING: clean, full speed', kind: 'good', durationMs: 2500 },
    ]);
  });

  it('preserves collision-specific notice timing and combines only the longer flash', () => {
    const event: SimEvent = { type: 'DamageDealt', tick: 1, target: 1, amount: 4, health: 96, cause: 'collision', against: 'obstacle', kind: 'scrape', impact: 1 };
    expect(presentationEvents(event, { ...context, collision: { obstacle: 'rock', onLedge: true } })).toEqual([
      { type: 'flash', target: 'hit', durationSec: 0.4, restart: false },
      { type: 'notice', text: 'Scraped a rock on the ledge: -4 health. Step inside to stay clear', kind: 'bad', durationMs: 2500 },
    ]);
  });

  it('emits heat messaging and alarm state as presentation data', () => {
    const event: SimEvent = { type: 'HeatChanged', tick: 1, heat: 10, delta: 2, cause: 'alarmRaised' };
    expect(presentationEvents(event, context)).toEqual([
      { type: 'heat', text: '+2 heat: alarm raised', alarm: true },
    ]);
  });

  it('maps event notices using presentation context without changing their wording', () => {
    const event: SimEvent = { type: 'LootPickedUp', tick: 1, player: 1, item: 'watch', value: 25, weight: 1, car: 0, loot: 0 };
    expect(presentationEvents(event, { ...context, itemName: () => 'Pocket watch' })).toEqual([
      { type: 'notice', text: '+ Pocket watch: $25, weight 1', kind: 'good', durationMs: 1800 },
    ]);
  });

  it('keeps roof-landing notices context-sensitive', () => {
    const event: SimEvent = { type: 'RoofLanded', tick: 1, player: 1, car: 0, on: 'platform', jumped: true };
    expect(presentationEvents(event, { ...context, roofFallAlert: { enabled: true, landedCar: true } })).toEqual([
      { type: 'notice', text: 'Short jump: you dropped onto the platform. The guards in this car heard you land. Run (Shift) to clear the gap', kind: 'warn', durationMs: 2500 },
    ]);
  });

  it('preserves the extraction notice when a recent spill is shown too', () => {
    const event: SimEvent = {
      type: 'RunEnded', tick: 1, player: 1, outcome: 'extracted', durationTicks: 1, boardingAttempts: 1, retry: false,
      countdownLeftSec: null, heat: 0, cashOut: 20, stashed: 0, lootMultiplier: 1.5, lootLeftValue: 0, lootLeftItems: 0,
    };
    expect(presentationEvents(event, { ...context, recentSpill: { what: 'a watch ($5)', at: 950 } })).toEqual([
      { type: 'notice', text: 'Extracted: $20 banked (x1.5 wanted bonus). Lost a watch ($5) on the landing', kind: 'warn', durationMs: 4500 },
    ]);
  });

  it('routes run-expiry audio alongside its notice', () => {
    const event: SimEvent = {
      type: 'RunEnded', tick: 1, player: 1, outcome: 'expired', durationTicks: 1, boardingAttempts: 1, retry: false,
      countdownLeftSec: null, heat: 0, cashOut: 0, stashed: 0, lootMultiplier: 1, lootLeftValue: 0, lootLeftItems: 0, endOfLine: true,
    };
    expect(presentationEvents(event, { ...context, wantedOnExpiry: -1 })).toEqual([
      { type: 'sound', sound: 'expired' },
      { type: 'notice', text: 'The train reached the end of the line: run expired, wanted level -1', kind: 'bad', durationMs: 3500 },
    ]);
  });

  it('waits for PersistentChanged before emitting a caught-run notice', () => {
    const event: SimEvent = {
      type: 'RunEnded', tick: 1, player: 1, outcome: 'caught', durationTicks: 1, boardingAttempts: 1, retry: false,
      countdownLeftSec: null, heat: 0, cashOut: 0, stashed: 0, lootMultiplier: 1, lootLeftValue: 0, lootLeftItems: 0,
    };
    expect(presentationEvents(event, context)).toEqual([]);
  });

  it('uses the night-stash details for the following day-start notice', () => {
    const event: SimEvent = { type: 'DayStarted', tick: 1, player: 1, day: 2, health: 100 };
    const campNight: Extract<SimEvent, { type: 'LootStashed' }> = { type: 'LootStashed', tick: 1, player: 1, value: 10, items: 1, fee: 3, paid: 2, stash: 8 };
    expect(presentationEvents(event, { ...context, day: { ...context.day, endCause: 'camp', campNight } })).toEqual([
      { type: 'notice', text: 'Made camp: $10 into your stash, supplies -$2 (all you had), stash $8 (lost if you die). health refilled. Day 2 starts', kind: 'warn', durationMs: 5000 },
    ]);
  });
});
