import { describe, it, expect } from 'vitest';
import type { SimEvent } from '@train-robber/sim';
import { createRunTracker, type SessionMeta } from '../src/runTracker';
import { compareVersions, experimentNumber, issueMarkdown, notesMarkdown, runVersion, summarize, toCsv } from '../src/playtestStats';

const meta: SessionMeta = {
  session: 's1', tester: 'dev', gameVersion: '0.0.0', configHash: 'h', preset: 'alpha-default',
  variants: { steering: 'heading', throttleModel: 'coast' }, seed: 'abc', mapId: 'alpha-flats', url: '?seed=abc', tickRateHz: 60,
};
const ev = (e: Record<string, unknown>) => e as unknown as SimEvent;

function playOne() {
  const t = createRunTracker(meta);
  expect(t.events([ev({ type: 'RunStarted', tick: 10, player: 1, runNumber: 1, trainId: 'bank' })], 'T0'))
    .toMatchObject([{ id: 's1#1', outcome: 'abandoned', durationTicks: 0 }]);
  t.events([
    ev({ type: 'RunPhaseChanged', tick: 20, player: 1, from: 'approach', to: 'boarding' }),
    ev({ type: 'BoardingAttempt', tick: 30, player: 1, result: 'fail', attempt: 1, meter: 0.1 }),
    ev({ type: 'DamageDealt', tick: 30, target: 1, amount: 25, health: 75, cause: 'boarding' }),
    ev({ type: 'BoardingAttempt', tick: 40, player: 1, result: 'good', attempt: 2, meter: 0.5 }),
    ev({ type: 'RunPhaseChanged', tick: 40, player: 1, from: 'boarding', to: 'aboard' }),
    ev({ type: 'CommandRejected', tick: 45, player: 1, command: 'jump', reason: 'aboard' }),
  ], 'T1');
  expect(t.note(50, 'felt fine', 'T1')).toMatchObject({ id: 's1#1', outcome: 'abandoned', durationTicks: 40, notes: [{ t: 50, text: 'felt fine' }] });
  const [rec] = t.events([
    ev({ type: 'RunPhaseChanged', tick: 130, player: 1, from: 'aboard', to: 'ended' }),
    ev({ type: 'RunEnded', tick: 130, player: 1, outcome: 'cancelled', durationTicks: 120, boardingAttempts: 2, retry: true }),
  ], 'T2');
  return { t, rec: rec! };
}

describe('run tracker', () => {
  it('summarizes a run from its events', () => {
    const { rec } = playOne();
    expect(rec).toMatchObject({
      id: 's1#1', trainId: 'bank', startTick: 10, startedAt: 'T0', endedAt: 'T2', outcome: 'retry', durationTicks: 120, durationSec: 2,
      boardingAttempts: 2, boarding: { perfect: 0, good: 1, fail: 1 }, furthestPhase: 'aboard', damageTaken: 25,
      commitToAboardSec: 0.5, rejections: { 'jump: aboard': 1 },
      notes: [{ t: 50, text: 'felt fine' }], tester: 'dev', seed: 'abc',
    });
  });
  it('records an expired run with its time left and heat, and ?set= values make their own setup', () => {
    const t = createRunTracker({ ...meta, overrides: { countdown: { scale: 4 } } });
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'blank-1', countdownSec: 600, wantedLevel: 0 })], 'T0');
    t.events([ev({ type: 'HeatChanged', tick: 5, heat: 10, delta: 10, cause: 'debug' })], 'T1');
    const [rec] = t.events([ev({ type: 'RunEnded', tick: 900, player: 1, outcome: 'expired', durationTicks: 900, boardingAttempts: 0, retry: false, countdownLeftSec: 0, heat: 10 })], 'T2');
    expect(rec).toMatchObject({ outcome: 'expired', countdownLeftSec: 0, heatAtEnd: 10 });
    const [s] = summarize([rec!]);
    expect(s!.setup).toBe('alpha-default · steering:heading throttleModel:coast · set countdown.scale=4');
    expect(s!.outcomes.expired).toBe(1);
  });
  it('counts guard sightings and throw-offs (PR #51), in the record and the CSV', () => {
    const t = createRunTracker(meta);
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'mail-express-1', countdownSec: 150, wantedLevel: 0 })], 'T0');
    t.events([
      ev({ type: 'PlayerSpotted', tick: 10, player: 1, guard: 0, car: 1 }),
      ev({ type: 'PlayerSpotted', tick: 20, player: 1, guard: 1, car: 2 }),
      ev({ type: 'ThrownOff', tick: 30, player: 1, guard: 1, car: 2 }),
    ], 'T1');
    const [rec] = t.events([ev({ type: 'RunEnded', tick: 600, player: 1, outcome: 'cancelled', durationTicks: 600, boardingAttempts: 1, retry: false, countdownLeftSec: 140, heat: 2 })], 'T2');
    expect(rec).toMatchObject({ spotted: 2, thrownOff: 1 });
    const [head, row] = toCsv([rec!]).split('\n');
    const cols = head!.split(',');
    expect(row!.split(',')[cols.indexOf('spotted')]).toBe('2');
    expect(row!.split(',')[cols.indexOf('thrownOff')]).toBe('1');
  });
  it('records the loot carried at run end: picked up minus dropped, shown in the summary and CSV', () => {
    const t = createRunTracker(meta);
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'mail-express-1', countdownSec: 150, wantedLevel: 0 })], 'T0');
    t.events([
      ev({ type: 'LootPickedUp', tick: 10, player: 1, item: 'cash-bundle', value: 40, weight: 1, car: 1, loot: 0 }),
      ev({ type: 'LootPickedUp', tick: 20, player: 1, item: 'strongbox', value: 300, weight: 6, car: 2, loot: 1 }),
      ev({ type: 'LootDropped', tick: 30, player: 1, item: 'cash-bundle', value: 40, weight: 1, car: 2, loot: 2 }),
    ], 'T1');
    const [rec] = t.events([ev({ type: 'RunEnded', tick: 600, player: 1, outcome: 'cancelled', durationTicks: 600, boardingAttempts: 1, retry: false, countdownLeftSec: 140, heat: 2 })], 'T2');
    expect(rec).toMatchObject({ lootValue: 300, lootItems: 1 });
    expect(summarize([rec!, { ...rec!, id: 'x', lootValue: 100 }, { ...rec!, id: 'old', lootValue: undefined }])[0]!.avgLoot).toBe(200);
    expect(toCsv([rec!]).split('\n')[1]).toContain(',300,1,');
  });
  it('records the loot left on the train and the experiment tag from the Play link', () => {
    const t = createRunTracker({ ...meta, exp: 'e1', setup: 'mid' });
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'mail-express-1', countdownSec: 150, wantedLevel: 0 })], 'T0');
    const [rec] = t.events([ev({ type: 'RunEnded', tick: 600, player: 1, outcome: 'extracted', durationTicks: 600, boardingAttempts: 1, retry: false, countdownLeftSec: 40, heat: 5, cashOut: 0, lootLeftValue: 420, lootLeftItems: 7 })], 'T2');
    expect(rec).toMatchObject({ exp: 'e1', setup: 'mid', lootLeftValue: 420, lootLeftItems: 7 });
    expect(toCsv([rec!]).split('\n')[1]).toContain(',420,7,e1,mid,');
  });
  it('M5: subtracts lost loot, records the wanted level, the day and the saved state after the outcome', () => {
    const t = createRunTracker(meta);
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'mail-express-1', countdownSec: 150, wantedLevel: 2, day: 3 })], 'T0');
    t.events([
      ev({ type: 'LootPickedUp', tick: 10, player: 1, item: 'cash-bundle', value: 40, weight: 1, car: 1, loot: 0 }),
      ev({ type: 'LootPickedUp', tick: 20, player: 1, item: 'letter', value: 5, weight: 0.1, car: 1, loot: 1 }),
      ev({ type: 'LootLost', tick: 30, player: 1, item: 'letter', value: 5, weight: 0.1, cause: 'thrownOff' }),
    ], 'T1');
    const recs = t.events([
      ev({ type: 'RunEnded', tick: 600, player: 1, outcome: 'cashedOut', durationTicks: 600, boardingAttempts: 1, retry: false, countdownLeftSec: 100, heat: 5, cashOut: 40 }),
      ev({ type: 'PersistentChanged', tick: 600, outcome: 'cashedOut', before: { wantedLevel: 2, bank: 0, lifetimeEarned: 0 }, after: { wantedLevel: 2, bank: 40, lifetimeEarned: 40 } }),
    ], 'T2');
    // The record is stored at RunEnded and again with the saved state.
    expect(recs).toHaveLength(2);
    expect(recs[1]).toMatchObject({ id: recs[0]!.id, lootValue: 40, lootItems: 1, lootLost: 5, cashOut: 40, wantedLevel: 2, day: 3, wantedAfter: 2, bankAfter: 40, lifetimeAfter: 40, practice: false });
    // A practice run says so.
    t.events([ev({ type: 'RunStarted', tick: 700, player: 1, runNumber: 2, trainId: 'mail-express-1', countdownSec: 150, wantedLevel: 3, practice: true })], 'T3');
    const [, p] = t.events([
      ev({ type: 'RunEnded', tick: 800, player: 1, outcome: 'expired', durationTicks: 100, boardingAttempts: 0, retry: false, countdownLeftSec: 0, heat: 0, cashOut: 0, practice: true }),
      ev({ type: 'PersistentChanged', tick: 800, outcome: 'expired', before: { wantedLevel: 2, bank: 40, lifetimeEarned: 40 }, after: { wantedLevel: 2, bank: 40, lifetimeEarned: 40 }, practice: true }),
    ], 'T4');
    expect(p).toMatchObject({ wantedLevel: 3, practice: true, wantedAfter: 2 });
  });
  it('M5: records the save id, and links a resumed run to the run it picked up', () => {
    const t = createRunTracker({ ...meta, saveId: 'save42' });
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'mail-1', countdownSec: 150, wantedLevel: 0 })], 'T0');
    const [first] = t.events([ev({ type: 'RunEnded', tick: 100, player: 1, outcome: 'cancelled', durationTicks: 100, boardingAttempts: 1, retry: false, countdownLeftSec: 140, heat: 0, cashOut: 0 })], 'T1');
    expect(first).toMatchObject({ saveId: 'save42' });
    expect(first!.resumedFrom).toBeUndefined();
    t.events([ev({ type: 'RunStarted', tick: 200, player: 1, runNumber: 2, trainId: 'mail-1', countdownSec: 150, wantedLevel: 0, resumed: true })], 'T2');
    const [second] = t.events([ev({ type: 'RunEnded', tick: 300, player: 1, outcome: 'expired', durationTicks: 300, boardingAttempts: 1, retry: false, countdownLeftSec: 0, heat: 0, cashOut: 0 })], 'T3');
    expect(second).toMatchObject({ resumedFrom: first!.id, saveId: 'save42' });
    // A fresh commit to that train later is not a resume.
    t.events([ev({ type: 'RunStarted', tick: 400, player: 1, runNumber: 3, trainId: 'mail-1', countdownSec: 150, wantedLevel: 1 })], 'T4');
    const [third] = t.events([ev({ type: 'RunEnded', tick: 500, player: 1, outcome: 'died', durationTicks: 100, boardingAttempts: 4, retry: false, countdownLeftSec: 100, heat: 0, cashOut: 0 })], 'T5');
    expect(third!.resumedFrom).toBeUndefined();
    expect(toCsv([second!]).split('\n')[1]).toContain('save42');
  });
  it('stakes PR: records what a run put in the saddlebag, then where it banked or that it was lost', () => {
    const t = createRunTracker(meta);
    const run = (n: number, stashed: number) => {
      t.events([ev({ type: 'RunStarted', tick: n * 100, player: 1, runNumber: n, trainId: 'mail-1', countdownSec: 150, wantedLevel: 1 })], 'T');
      return t.events([
        ev({ type: 'RunEnded', tick: n * 100 + 50, player: 1, outcome: 'extracted', durationTicks: 50, boardingAttempts: 1, retry: false, countdownLeftSec: 50, heat: 5, cashOut: 0, stashed, lootMultiplier: 1.25 }),
        ev({ type: 'PersistentChanged', tick: n * 100 + 50, outcome: 'extracted', before: { wantedLevel: 1, bank: 0, lifetimeEarned: 0 }, after: { wantedLevel: 1, bank: 0, lifetimeEarned: 0 } }),
      ], 'T');
    };
    expect(run(1, 50)[1]).toMatchObject({ stashed: 50, cashOut: 0, wantedAfter: 1 });
    run(2, 30);
    const banked = t.events([ev({ type: 'LootBanked', tick: 400, player: 1, value: 80, items: 3, runs: 2, place: 'town2' })], 'T');
    expect(banked.map((r) => [r.runNumber, r.stashFate, r.bankedAt])).toEqual([[1, 'banked', 'town2'], [2, 'banked', 'town2']]);
    expect(banked[0]).toMatchObject({ wantedAfter: 1 });
    run(3, 20);
    const lost = t.events([ev({ type: 'SaddlebagLost', tick: 500, player: 1, value: 20, items: 1, cause: 'died' })], 'T');
    expect(lost.map((r) => [r.runNumber, r.stashFate])).toEqual([[3, 'lost']]);
  });
  it('a note after a run updates the last run', () => {
    const { t } = playOne();
    expect(t.note(200, 'later', 'T3')?.notes.map((n) => n.text)).toEqual(['felt fine', 'later']);
  });
  it('an open run is abandoned when the page closes', () => {
    const t = createRunTracker(meta);
    expect(t.abandon(5, 'T')).toBeNull();
    t.events([ev({ type: 'RunStarted', tick: 10, player: 1, runNumber: 3, trainId: 'mail' })], 'T0');
    expect(t.abandon(70, 'T9')).toMatchObject({ id: 's1#3', outcome: 'abandoned', durationTicks: 60, furthestPhase: 'approach' });
  });
});

describe('playtest stats', () => {
  const { rec } = playOne();
  const died = { ...rec, id: 's1#2', outcome: 'died' as const, boarding: { perfect: 1, good: 0, fail: 1 }, furthestPhase: 'boarding' as const, notes: [] };
  const other = { ...rec, id: 's2#1', variants: { steering: 'screen', throttleModel: 'coast' }, tester: 'sam' };
  it('groups runs by setup', () => {
    const [a, b] = summarize([rec, died, other]);
    expect(a).toMatchObject({ setup: 'alpha-default · steering:heading throttleModel:coast', runs: 2, testers: 1, aboard: 0.5, notes: 1 });
    expect(a!.outcomes).toEqual({ died: 1, cancelled: 0, expired: 0, extracted: 0, cashedOut: 0, caught: 0, retry: 1, abandoned: 0 });
    expect(a!.perfect).toBe(0.25);
    expect(a!.medianToAboardSec).toBe(0.5);
    expect(b).toMatchObject({ runs: 1, setup: 'alpha-default · steering:screen throttleModel:coast' });
  });
  it('writes CSV with quoted notes and a markdown issue body', () => {
    const csv = toCsv([{ ...rec, notes: [{ t: 1, text: 'a, "b"' }] }]).split('\n');
    expect(csv[0]).toMatch(/^startedAt,tester,preset,variants/);
    expect(csv[1]).toContain('"a, ""b"""');
    const md = issueMarkdown([rec, other]);
    expect(md).toContain('Playtest results from dev, sam: 2 runs on version unknown.');
    expect(md).toContain('felt fine');
    expect(issueMarkdown([rec, other], 100).length).toBeLessThanOrEqual(100);
  });
});

describe('playtest versions and notes export', () => {
  const { rec } = playOne();
  const newer = { ...rec, id: 's2#1', gameVersion: '0.2.1', notes: [{ t: 7, text: 'heat rose too fast' }] };
  const bare = { ...rec, id: 's3#1', gameVersion: '0.2.0', notes: [] };

  it('treats 0.0.0 as unknown and sorts versions newest first', () => {
    expect(runVersion(rec)).toBe('unknown');
    expect(runVersion(newer)).toBe('0.2.1');
    expect(['unknown', '0.2.0-mud-effect', '0.2.0', '0.10.0', '0.2.1', '0.2.0-junctions'].sort(compareVersions))
      .toEqual(['0.10.0', '0.2.1', '0.2.0', '0.2.0-junctions', '0.2.0-mud-effect', 'unknown']);
    expect(runVersion({ gameVersion: '0.2.0-mud-effect' })).toBe('0.2.0-mud-effect');
    // PR preview tags sort by PR number, not as text.
    expect(['0.2.5-pr100', '0.2.5-pr92', '0.2.5'].sort(compareVersions)).toEqual(['0.2.5', '0.2.5-pr92', '0.2.5-pr100']);
  });
  it('exports notes grouped by version, with the filters that picked them', () => {
    const md = notesMarkdown([rec, newer, bare], ['outcome retry']);
    expect(md).toContain('## Playtest notes: 0.2.1, 0.2.0, unknown');
    expect(md).toContain('3 runs, 2 notes (filtered by outcome retry).');
    expect(md.indexOf('### 0.2.1')).toBeLessThan(md.indexOf('### unknown'));
    expect(md).toContain('- tick 7: heat rose too fast');
    expect(md).toContain('- tick 50: felt fine');
    expect(md).toMatch(/### 0\.2\.0\n\n_No notes._/);
  });
  it('a tagged version gets its own group and file name', () => {
    const md = notesMarkdown([newer, { ...newer, id: 's4#1', gameVersion: '0.2.1-mud-effect', notes: [{ t: 9, text: 'mud too sticky' }] }]);
    expect(md).toContain('## Playtest notes: 0.2.1, 0.2.1-mud-effect');
    expect(md).toMatch(/### 0\.2\.1-mud-effect\n\n.*\n- tick 9: mud too sticky/);
  });
  it('a single version gets no subheadings', () => {
    expect(notesMarkdown([newer])).not.toContain('###');
  });
});

describe('mount results (issue #79)', () => {
  it('records mount jumps by meter result and the experiment number shares them out', () => {
    const t = createRunTracker(meta);
    t.events([ev({ type: 'RunStarted', tick: 0, player: 1, runNumber: 1, trainId: 'mail-express-1', countdownSec: 150, wantedLevel: 0 })], 'T0');
    t.events([
      ev({ type: 'MountAttempt', tick: 10, player: 1, result: 'fail', attempt: 1, meter: 0.1 }),
      ev({ type: 'MountAttempt', tick: 20, player: 1, result: 'good', attempt: 2, meter: 0.5 }),
    ], 'T1');
    const [rec] = t.events([ev({ type: 'RunEnded', tick: 30, player: 1, outcome: 'extracted', durationTicks: 30, boardingAttempts: 1, retry: false, countdownLeftSec: 100, heat: 0, cashOut: 10 })], 'T2');
    expect(rec).toMatchObject({ mountAttempts: 2, mounts: { perfect: 0, good: 1, fail: 1 } });
    expect(experimentNumber('mounts', [rec!])).toBe('2.0 (0% / 50% / 50%)');
    // Older records without results show a dash.
    expect(experimentNumber('mounts', [{ ...rec!, mounts: undefined }])).toBe('–');
  });
});
