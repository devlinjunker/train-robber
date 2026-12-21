import { describe, it, expect } from 'vitest';
import { derive, loadContent, merge, overridesFromSet, resolveConfig, setEntries, type ContentSet } from '../src';

const base = {
  schemaVersion: 1,
  sim: { tickRateHz: 60 },
  logging: { hashEverySec: 1, events: [] },
  player: { speedTilesPerSec: 8, crouch: { speedScale: 0.25 } },
  commit: { rangeTiles: 12, timerSec: 2, closeRangeTiles: 4, promptSwitch: true, switchTimerSec: 3, cancelInPlace: true, switchRangeTiles: 30, autoSwitch: false, autoSwitchMarginTiles: 4 },
  boarding: {
    rangeTiles: 2, speedToleranceTilesPerSec: 1.5,
    meter: { sweepPeriodSec: 1.2, matchedSweepPeriodSec: 1.8, zoneWidths: [0.1, 0.25] },
    failure: { stunSec: 1.5, damageFraction: 0.25, horseSpeedScale: 0.5 },
    landing: { stumbleSec: 0.5, stumbleSpeedScale: 0.5, goodStumbleInTiles: 2 },
    targets: { doors: true, platforms: 'train-end', sideLadders: true },
    ladderPerfectOnly: true,
    doorPeek: { enabled: true, rangeTiles: 6, coneHalfAngleDeg: 45, sightTiles: 10, nearOpeningTiles: 2.5 },
  },
  health: { max: 100, scope: 'day' },
  life: { mode: 'day', trainsPerDay: 0, days: 0, tickets: [], seedPerLife: true, resumeOnReload: true },
  day: { clock: false, lengthSec: 720, duskSec: 120, nightGraceSec: 60, nightLossShare: 0.5, dawnHour: 6, nightfallHour: 20, campTimelapseSec: 4, nightSkipSec: 600, lastTrain: { enabled: true, lootMult: 1.5, extraGuards: 1, startHeat: 10 } },
  score: { cashWeight: 1, perRobbery: 0, perDay: 0 },
  poster: { show: true, nameSet: 'western' },
  collision: { damageFraction: 0.1, obstacleDamageFraction: 0.1, scrapeDamageFraction: 0.01, minImpactTilesPerSec: 2, fullImpactTilesPerSec: 8, offRunMinImpactTilesPerSec: 6, cooldownSec: 1, obstacleCanKill: true },
  playtest: { quickRetry: true, quickRetryGapTiles: 60, debugHeatStep: 10, initialLifetimeEarned: null, edgeGuards: false, endDayKey: true, startAboard: false },
  horse: {
    maxSpeed: 14, accel: 8, brake: 12, dragTilesPerSec2: 4, cruiseTargetRateTilesPerSec2: 10,
    slowZoneSpeedScale: 0.5, waterSpeedScale: 0.25, turnRateDegPerSec: 120, steering: 'screen', throttleModel: 'hold', runOffSec: 3,
    boost: { enabled: true, durationSec: 1.5, topSpeedScale: 1.4, cooldownSec: 6, accelTilesPerSec2: 20 },
    shy: { enabled: true, steer: true, turnTicks: 1, lookaheadSec: 0.25, minLookTiles: 1.5, safeSpeedTilesPerSec: 5, brakeTilesPerSec2: 25 },
  },
  ai: {
    guardCatch: 'heat-only', patrolSpeedTilesPerSec: 1.5, patrolPauseSec: 1.5, chaseSpeedTilesPerSec: 5, turnRateDegPerSec: 240,
    sight: { rangeTiles: 7, ledgeRangeTiles: 30, coneHalfAngleDeg: 40, crouchCoverMin: 0.4 }, noise: { walkRadiusTiles: 1.5, runRadiusTiles: 5, crouchRadiusTiles: 0.3, searchRadiusTiles: 3, stumbleRadiusTiles: 5, whistleRadiusTiles: 3.75, whistleSec: 1.5 },
    matchPlayerSpeed: { outside: true, inside: false, scale: 1 },
    alertAfterSec: 1, calmSec: 4, alertCalmSec: 6, loseSightSec: 3, catchRangeTiles: 0.8, thrownOffLootShare: 0.5, thrownOffDamageFraction: 0.35, fellLootShare: 0.5, roofFallLootShare: 0.5, suspiciousStepOutside: true, suspiciousApproach: true,
    heatGuards: { enabled: true, sightBonusTiles: [0, 2, 4], calmBonusSec: [0, 1, 2], searchBonusSec: [0, 1, 2], hearingScale: [1, 1.15, 1.3], chaseBonusTilesPerSec: [0, 0.5, 1], roundsBonusShare: [0, 0.25, 0.5] },
    guardMemory: { enabled: true, sightBonusTiles: 5, hearingScale: 1.25 },
    search: { enabled: true, whenSuspicious: true, distractions: true, lookAroundSec: 5, reachTimeoutSec: 10, radiusTiles: 12, maxSpots: 5, peekSec: 0.75, afterSearch: 'sweep', sweepTurnRateDegPerSec: 30, sweepSec: 2.5, speedTilesPerSec: 2.5, places: { doors: true, gaps: true, cover: true } },
    rounds: { share: 0.5, reachCars: 1, walkerChance: 0.5, pauseSec: 8, walkerSpeedTilesPerSec: 1.5 },
    talk: { enabled: true, rangeTiles: 2.5, durationSec: 8, cooldownSec: 20, sightScale: 0.25 },
  },
  extraction: {
    arrivalDelaySec: [5, 20], paceWindowSec: 10, rewhistleCooldownSec: 5, laneOffsetTiles: 2, dropBackSec: 3, alongsideRangeTiles: 3, mountRangeTiles: 4,
    doorReachTiles: 1.5, meter: { sweepPeriodSec: 1.85, zoneWidths: [0.03, 0.15] }, mountSpill: 'random', spillShare: 0.3, stuckSec: 3, passThroughBeyondTiles: 30, goodMountStunSec: 1, paceClockRangeTiles: 5, paceResetTiles: 10, mudSpeedScale: 1, unstick: 'reroute',
  },
  world: { mode: 'separate' },
  outside: {
    ledges: true, platformDepthTiles: 1, couplingGapTiles: 1, gangwayWidthTiles: 3, ledgeWidthTiles: 0.33, seeThroughDoorways: true,
    platformSpeedTilesPerSec: 4, ledgeSpeedTilesPerSec: 1.2, platformNoise: 1, ledgeNoiseRadiusTiles: 1.5, scrape: { glanceTiles: 0.3, knockOff: true, closeDoors: false },
    roof: {
      enabled: true, ladderEnds: 'both', ladderCarShare: 0.67, ladderRow: 1, ladderReachTiles: 1, climbSec: 1, sideLadder: { end: 'rear', fromEndTiles: 3, perTrain: 1 }, climbSafeShare: 0.3, speedTilesPerSec: 5,
      noise: { walkRadiusTiles: 3, runRadiusTiles: 6, crouchRadiusTiles: 1.5, landRadiusTiles: 6, landSec: 0.25 },
      edgeSeenTiles: 1.5, crouchEdgeSeenTiles: 0.5, guardSightTiles: 30, guardsClimb: true, guardJump: { enabled: true, shortShare: 0.25 }, dropStumbleSec: 0.6,
      jump: { airSec: 0.5, pushTiles: 0.75, liftTiles: 0.6 }, fallAlert: { enabled: true, cars: 1, checkSec: 8, landedCar: true }, slip: { enabled: true, thresholdTilesPerSec2: 1.2, slideTilesPerSec: 3, leanSec: 0.3, cooldownSec: 1, guards: true, guardCatchSec: 0.8 }, hatch: { cars: 'prize', share: 0.5, climbSec: 1.5, reachTiles: 1 },
    },
  },
  countdown: { enabled: true, startsAt: 'commit', scale: 1, graceSec: 3, trainClock: 'fixed-countdown' },
  heat: { maxHeat: 100, bandEdgeShares: [0.3333, 0.6667], sources: { shotFired: 2, alarmRaised: 15, playerSpotted: 5, actorKilled: 8, lootTaken: 2 }, lootHeatScale: 1, boardingResistanceAt: null },
  loot: { densityScale: 1, prizePlacement: 'guarded', prize: { searchTimeScale: 2.7, searchNoiseTiles: 6 } },
  trains: { blank: { name: 'Blank', route: 'main', speedTilesPerSec: 9, engine: 'engine', carType: 'blank-car', carCount: 3, requireSideDoors: 'off', countdown: { baseSec: 150 }, verbs: [] } },
  trainMix: { mode: 'map', mailTrain: 'blank', blankTrain: 'blank', trainCount: 3, blankShare: 0 },
  carry: { limitEnabled: true, slowdownEnabled: true, maxWeight: 10, maxItems: 20, slowdownFromWeight: 6, minSpeedScale: 0.5, prizeSpeedScale: 0.7 },
  verbs: { search: { searchTimeSec: 1.2, hiddenSearchTimeSec: 1.8, timeScale: 1, walkSpeedScale: 0.3, cancelRangeTiles: 1.5, reachTiles: 1.2, hiddenLoot: false }, throw: { perRun: 2, rangeTiles: 6, noiseRadiusTiles: 6, checkSec: 6, overFurniture: true } },
  combat: { enabled: false, player: { startHand: 'rock', rounds: 6, spareRounds: 12, drawSec: 0.8, shotGapSec: 0.35, reloadSec: 3, spreadDeg: 3, runSpreadDeg: 9 }, shot: { speedTilesPerSec: 30, rangeTiles: 12, hearTiles: 15, restOfTrain: { remember: true, respond: 'none' }, hitRadiusTiles: 0.4 }, guards: { alertOnDrawnGun: true, hitPoints: 2, atHeatBand: 2, afterPlayerFires: true, rangeTiles: 9, aimSec: 0.6, cooldownSec: 1.6, damage: 15, spreadDeg: 6 } },
  hud: { showTrainNames: true, showTownEta: false, lootTotalSec: 4, stretchBannerSec: 4, stretchSigns: true, stretchZoom: 'cap', stretchZoomOut: { flats: 0.35 }, stretchZoomEaseSec: 3, summaryDelaySec: 3.5, lostLootSec: 3.5, peekNextCar: { enabled: true, rangeTiles: 9, coneMarginTiles: 4, matchGuardSight: true } },
  camera: { scoutZoomOnlyStill: false, ridingMinZoom: 0.5, stillTilesPerSec: 0.5 },
  audio: { volume: 1, tickVolume: 1, tickEverySec: 30, finalCountdownSec: 30, finalTickEverySec: 1 },
  trainApproach: { sound: true, volume: 0.9, rumbleVolume: 1, whistleVolume: 1, triggerTiles: 60, whistle: true, whistleTiles: [60, 15], edgeGlow: { enabled: false, startTiles: 40, far: { scale: 0.6, opacity: 0.45, pulseHz: 1.6 }, near: { scale: 1, opacity: 1, pulseHz: 1.6 } }, holdSec: 1.5, onScreenVolume: 0.15 },
  wanted: { maxLevel: 5, guardBonus: [0, 1, 1, 2, 2, 3], forceLevel: null, perThrowOff: 1, perHeatRoll: 1, heatRollStacks: false, decay: 'per-day', decayPerDay: 1, practiceMoves: false, lootBonusPerLevel: 0.25 },
  outcomePolicy: {
    died: { bankRunLoot: false, wantedDelta: 0, heatRoll: true, bankLossFraction: 0, reset: [] },
    cancelled: { bankRunLoot: false, wantedDelta: 0, heatRoll: true },
    expired: { bankRunLoot: false, wantedDelta: 1, heatRoll: true },
    extracted: { bankRunLoot: true, wantedDelta: 0, heatRoll: true },
    cashedOut: { bankRunLoot: true, wantedDelta: 0, heatRoll: true },
    caught: { bankRunLoot: true, wantedDelta: 0, heatRoll: true },
  },
  bank: { atCamp: true, campHoldSec: 3, campStopSpeedTilesPerSec: 1, campLeaveTiles: 10, campDistanceTiles: 60, campDistancePerWantedTiles: 10, coverDistanceScale: 0.5, coverRadiusTiles: 3, coverMinTiles: 6, campGroundRadiusTiles: 2, trainSightTiles: 40, crashSpillShare: 0.25, crashSpillMinImpactTilesPerSec: 6, campStash: true, campFee: 100, campFeePerWanted: 50, campFeeMaxShare: 0.25, campHeals: false, stageHome: true, stageTownTiles: 30 },
  cashOut: { enabled: true, closeDoors: true, closeDoorsOnThrownOff: true, shutDoorsEndRun: true, doorsReopenSec: 0 },
};

const variant = (group: string, id: string, patch: object) =>
  ({ file: `variants/${id}.json`, data: { schemaVersion: 1, id, group, label: id, question: '?', patch } });

const car = (carType: string) => ({
  carType, size: { cols: 2, rows: 2 }, legend: ['wall'], cells: [[4, 0]], entryPoints: [], lootSlots: [], guardSpawns: [], patrols: {},
  roofAccess: [], corridor: false, source: { file: `${carType}.tmj`, hash: '0' },
});
const catalogs = {
  cellTypes: { file: 'base/cell-types.json', data: { schemaVersion: 1, cellTypes: [{ id: 'wall', blocksMove: true, blocksSight: true, cover: 1, colour: '#000000' }] } },
  items: { file: 'base/items.json', data: { schemaVersion: 1, items: { letter: { name: 'Letter', value: 5, weight: 0.1, category: 'mail', slotTags: ['small'] } } } },
  lootTables: { file: 'base/loot-tables.json', data: { schemaVersion: 1, lootTables: { mail: { items: [{ item: 'letter', weight: 1 }] } } } },
  carTemplates: { file: 'base/car-templates.json', data: { schemaVersion: 1, generatedBy: 'test', cars: { engine: car('engine'), 'blank-car': car('blank-car') } } },
};

function content(extra: Partial<ContentSet> = {}): ContentSet {
  return {
    base: { file: 'base/game.json', data: base },
    catalogs,
    variants: [
      variant('boardingFailure', 'time-and-damage', {}),
      variant('boardingFailure', 'time-only', { boarding: { failure: { damageFraction: 0 } } }),
    ],
    presets: [{ file: 'presets/p.json', data: { schemaVersion: 1, id: 'p', variants: { boardingFailure: 'time-and-damage' } } }],
    ...extra,
  };
}

describe('derive', () => {
  it('turns seconds into whole ticks and rates into per-tick values', () => {
    const d = derive({ stunSec: 1.5, delaySec: [2, 4.01], speedTilesPerSec: 9 }, 60);
    expect(d.stunTicks).toBe(90);
    expect(d.delayTicks).toEqual([120, 241]);
    expect(d.speedTilesPerTick).toBeCloseTo(0.15, 12);
    expect(d.stunSec).toBe(1.5);
  });
  it('precomputes cosine thresholds and per-tick rotations', () => {
    const d = derive({ sightHalfAngleDeg: 60, turnRateDegPerSec: 120 }, 60);
    expect(d.sightCos).toBeCloseTo(0.5, 12);
    expect(d.turnRateCosPerTick).toBeCloseTo(Math.cos((2 * Math.PI) / 180), 12);
    expect(d.turnRateSinPerTick).toBeCloseTo(Math.sin((2 * Math.PI) / 180), 12);
  });
  it('rejects a source key that collides with a derived one', () => {
    expect(() => derive({ stunSec: 1, stunTicks: 60 }, 60)).toThrow(/stunTicks/);
  });
});

describe('merge', () => {
  it('deep-merges objects, replaces arrays and removes null keys', () => {
    expect(merge({ a: { b: 1, c: 2 }, l: [1, 2], x: 1 }, { a: { b: 3 }, l: [9], x: null })).toEqual({ a: { b: 3, c: 2 }, l: [9] });
  });
});

describe('resolveConfig', () => {
  it('derives, freezes and hashes deterministically', () => {
    const a = resolveConfig(loadContent(content()), { preset: 'p' });
    expect(a.values.boarding.failure.stunTicks).toBe(90);
    expect(a.values.boarding.meter.sweepPeriodTicks).toBe(72);
    expect(a.values.boarding.meter.matchedSweepPeriodTicks).toBe(108);
    expect(a.values.boarding.landing.stumbleTicks).toBe(30);
    expect(a.values.logging.hashEveryTicks).toBe(60);
    expect(a.values.trains.blank!.speedTilesPerTick).toBeCloseTo(0.15, 12);
    expect(a.values.horse.turnRateCosPerTick).toBeCloseTo(Math.cos((2 * Math.PI) / 180), 12);
    expect(Object.isFrozen(a.values.boarding.meter.zoneWidths)).toBe(true);
    expect(a.hash).toBe(resolveConfig(loadContent(content()), { preset: 'p' }).hash);
  });
  it('switches a variant and records the choice', () => {
    const r = resolveConfig(loadContent(content()), { preset: 'p', variants: { boardingFailure: 'time-only' } });
    expect(r.values.boarding.failure.damageFraction).toBe(0);
    expect(r.variants).toEqual({ boardingFailure: 'time-only' });
    expect(r.hash).not.toBe(resolveConfig(loadContent(content()), { preset: 'p' }).hash);
  });
  it('derives tick counts from the resolved tick rate', () => {
    const r = resolveConfig(loadContent(content()), { preset: 'p', overrides: { sim: { tickRateHz: 30 } } });
    expect(r.values.boarding.failure.stunTicks).toBe(45);
  });
  it('rejects unknown keys with the path', () => {
    expect(() => resolveConfig(loadContent(content()), { preset: 'p', overrides: { player: { speedTilesPerSecc: 1 } } }))
      .toThrow(/at player: Unrecognized key/);
  });
  it('rejects two groups patching the same value', () => {
    const c = content();
    c.variants.push(variant('other', 'x', { boarding: { failure: { damageFraction: 1 } } }));
    c.presets[0]!.data = { schemaVersion: 1, id: 'p', variants: { boardingFailure: 'time-only', other: 'x' } };
    expect(() => resolveConfig(loadContent(c), { preset: 'p' })).toThrow(/also patched by group boardingFailure/);
  });
  it('requires a preset to choose every group', () => {
    const c = content();
    c.variants.push(variant('other', 'x', {}));
    expect(() => resolveConfig(loadContent(c), { preset: 'p' })).toThrow(/presets\/p.json at variants.other/);
  });
  it('names the file of a malformed variant', () => {
    const c = content({ variants: [{ file: 'variants/bad.json', data: { schemaVersion: 2 } }] });
    expect(() => loadContent(c)).toThrow(/^variants\/bad.json at schemaVersion/);
  });
  it('derives the grace window and the heat bands\' guard timers per tick (M6b)', () => {
    const r = resolveConfig(loadContent(content()), { preset: 'p' });
    expect(r.values.countdown.graceTicks).toBe(180);
    expect(r.values.ai.heatGuards.calmBonusTicks).toEqual([0, 60, 120]);
    expect(r.values.ai.heatGuards.searchBonusTicks).toEqual([0, 60, 120]);
    expect(r.values.ai.heatGuards.chaseBonusTilesPerTick[2]).toBeCloseTo(1 / 60, 12);
    expect(r.warnings).toEqual([]);
    expect(r.values.trains.blank!.countdown.baseTicks).toBe(9000);
  });

  it('derives the guards\' cone threshold, timers and speeds, and the boost timers (phase 2 M3)', () => {
    const r = resolveConfig(loadContent(content()), { preset: 'p' });
    const ai = r.values.ai;
    expect(ai.sight.coneCos).toBeCloseTo(Math.cos((40 * Math.PI) / 180), 12);
    expect([ai.alertAfterTicks, ai.calmTicks, ai.alertCalmTicks, ai.patrolPauseTicks]).toEqual([60, 240, 360, 90]);
    expect(ai.chaseSpeedTilesPerTick).toBeCloseTo(5 / 60, 12);
    expect(ai.turnRateCosPerTick).toBeCloseTo(Math.cos((4 * Math.PI) / 180), 12);
    expect([r.values.horse.boost.durationTicks, r.values.horse.boost.cooldownTicks]).toEqual([90, 360]);
  });
});

describe('presets that build on others', () => {
  const withChild = (child: object) => content({
    presets: [
      { file: 'presets/p.json', data: { schemaVersion: 1, id: 'p', variants: { boardingFailure: 'time-only' }, values: { countdown: { scale: 2 }, health: { max: 80 } } } },
      { file: 'presets/child.json', data: { schemaVersion: 1, id: 'child', extends: 'p', variants: {}, ...child } },
    ],
  });
  it('inherit the parent\'s variants and values, with their own values on top', () => {
    const r = resolveConfig(loadContent(withChild({ values: { countdown: { scale: 4 }, loot: { densityScale: 4 } } })), { preset: 'child' });
    expect(r.preset).toBe('child');
    expect(r.variants).toEqual({ boardingFailure: 'time-only' });
    expect(r.values.boarding.failure.damageFraction).toBe(0);
    expect(r.values.countdown.scale).toBe(4);
    expect(r.values.loot.densityScale).toBe(4);
    expect(r.values.health.max).toBe(80);
  });
  it('pick per map with mapVariants, unless a preset further down picks the group or the URL does', () => {
    const c = content({
      presets: [
        { file: 'presets/p.json', data: { schemaVersion: 1, id: 'p', variants: { boardingFailure: 'time-and-damage' }, mapVariants: { flats: { boardingFailure: 'time-only' } } } },
        { file: 'presets/keeps.json', data: { schemaVersion: 1, id: 'keeps', extends: 'p', variants: {} } },
        { file: 'presets/own.json', data: { schemaVersion: 1, id: 'own', extends: 'p', variants: { boardingFailure: 'time-and-damage' } } },
      ],
    });
    const l = loadContent(c);
    expect(resolveConfig(l, { preset: 'p' }).variants.boardingFailure).toBe('time-and-damage');
    expect(resolveConfig(l, { preset: 'p', map: 'other' }).variants.boardingFailure).toBe('time-and-damage');
    expect(resolveConfig(l, { preset: 'p', map: 'flats' }).variants.boardingFailure).toBe('time-only');
    expect(resolveConfig(l, { preset: 'keeps', map: 'flats' }).variants.boardingFailure).toBe('time-only');
    expect(resolveConfig(l, { preset: 'own', map: 'flats' }).variants.boardingFailure).toBe('time-and-damage');
    expect(resolveConfig(l, { preset: 'p', map: 'flats', variants: { boardingFailure: 'time-and-damage' } }).variants.boardingFailure).toBe('time-and-damage');
    const bad = content({ presets: [{ file: 'presets/p.json', data: { schemaVersion: 1, id: 'p', variants: { boardingFailure: 'time-only' }, mapVariants: { flats: { boardingFailure: 'nope' } } } }] });
    expect(() => loadContent(bad)).toThrow(/presets\/p.json at mapVariants.flats.boardingFailure: unknown variant boardingFailure:nope/);
  });
  it('lose to URL variants and overrides', () => {
    const r = resolveConfig(loadContent(withChild({ values: { countdown: { scale: 4 } } })), {
      preset: 'child', variants: { boardingFailure: 'time-and-damage' }, overrides: { countdown: { scale: 1.5 } },
    });
    expect(r.values.boarding.failure.damageFraction).toBe(0.25);
    expect(r.values.countdown.scale).toBe(1.5);
    expect(r.overrides).toEqual({ countdown: { scale: 1.5 } });
  });
  it('name an unknown parent and refuse a loop', () => {
    expect(() => resolveConfig(loadContent(withChild({ extends: 'nope' })), { preset: 'child' })).toThrow(/presets\/child.json at extends: unknown preset nope/);
    const loop = content({
      presets: [
        { file: 'presets/a.json', data: { schemaVersion: 1, id: 'a', extends: 'b', variants: {} } },
        { file: 'presets/b.json', data: { schemaVersion: 1, id: 'b', extends: 'a', variants: { boardingFailure: 'time-only' } } },
      ],
    });
    expect(() => resolveConfig(loadContent(loop), { preset: 'a' })).toThrow(/extends itself/);
  });
  it('validate their values like any override', () => {
    expect(() => resolveConfig(loadContent(withChild({ values: { countdown: { scael: 4 } } })), { preset: 'child' })).toThrow(/at countdown: Unrecognized key/);
  });
});

describe('?set= overrides', () => {
  it('turn dotted paths into a nested tree, reading values as JSON', () => {
    expect(overridesFromSet(['countdown.scale=4', 'heat.sources.lootTaken=3', 'commit.timerSec=null', 'heat.boardingResistanceAt=null', 'horse.steering=screen']))
      .toEqual({ countdown: { scale: 4 }, heat: { sources: { lootTaken: 3 }, boardingResistanceAt: null }, commit: { timerSec: null }, horse: { steering: 'screen' } });
  });
  it('keep the last value for a path and skip anything aimed at a prototype', () => {
    expect(overridesFromSet(['countdown.scale=2', 'countdown.scale=3', '__proto__.polluted=1', 'a.constructor.b=1', '=5'])).toEqual({ countdown: { scale: 3 } });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
  it('round-trip through setEntries for display', () => {
    expect(setEntries(overridesFromSet(['countdown.scale=4', 'loot.densityScale=4']))).toEqual(['countdown.scale=4', 'loot.densityScale=4']);
  });
  it('resolve into the config and are recorded', () => {
    const r = resolveConfig(loadContent(content()), { preset: 'p', overrides: overridesFromSet(['countdown.scale=4']) });
    expect(r.values.countdown.scale).toBe(4);
    expect(r.overrides).toEqual({ countdown: { scale: 4 } });
  });
  it('drop retired keys with a warning instead of failing (M6b: old logs and saved experiments)', () => {
    const sets = ['heat.heatDrainFactor=2', 'heat.sources.timeAboardPerSec=0.33', 'heat.sources.lootTaken=3'];
    const r = resolveConfig(loadContent(content()), { preset: 'p', overrides: overridesFromSet(sets) });
    expect(r.values.heat.sources.lootTaken).toBe(3);
    expect(r.overrides).toEqual({ heat: { sources: { lootTaken: 3 } } });
    expect(r.warnings).toEqual(['heat.heatDrainFactor was removed from the config and is ignored', 'heat.sources.timeAboardPerSec was removed from the config and is ignored']);
  });
  it('load a removed preset as its replacement, with a warning', () => {
    const c = content();
    c.presets.push({ file: 'presets/alpha-default.json', data: { schemaVersion: 1, id: 'alpha-default', extends: 'p', variants: {} } });
    const r = resolveConfig(loadContent(c), { preset: 'no-time-aboard-heat' });
    expect(r.preset).toBe('alpha-default');
    expect(r.warnings).toEqual(['preset no-time-aboard-heat was removed; using alpha-default']);
  });
});

describe('presets that build on others, two levels deep', () => {
  const withPresets = (...presets: object[]) => content({ presets: [
    { file: 'presets/p.json', data: { schemaVersion: 1, id: 'p', variants: { boardingFailure: 'time-and-damage' } } },
    ...presets.map((data, i) => ({ file: `presets/x${i}.json`, data: { schemaVersion: 1, ...data } })),
  ] });
  it('inherits variants, overrides some, and sets values before URL overrides', () => {
    const c = loadContent(withPresets(
      { id: 'long', extends: 'p', variants: {}, values: { trains: { blank: { carCount: 6 } }, countdown: { scale: 4 } } },
      { id: 'longer', extends: 'long', variants: { boardingFailure: 'time-only' }, values: { countdown: { scale: 5 } } },
    ));
    const long = resolveConfig(c, { preset: 'long' });
    expect(long.variants).toEqual({ boardingFailure: 'time-and-damage' });
    expect([long.values.trains.blank!.carCount, long.values.countdown.scale]).toEqual([6, 4]);
    const longer = resolveConfig(c, { preset: 'longer' });
    expect(longer.variants).toEqual({ boardingFailure: 'time-only' });
    expect([longer.values.trains.blank!.carCount, longer.values.countdown.scale, longer.values.boarding.failure.damageFraction]).toEqual([6, 5, 0]);
    expect(resolveConfig(c, { preset: 'longer', overrides: { countdown: { scale: 2 } } }).values.countdown.scale).toBe(2);
  });
});

describe('catalogs and cross-references', () => {
  it('merges the catalogs into the config, where the hash covers them', () => {
    const r = resolveConfig(loadContent(content()), { preset: 'p' });
    expect(r.values.carTemplates.engine!.carType).toBe('engine');
    expect(r.values.items.letter!.weight).toBe(0.1);
    const changed = content();
    (changed.catalogs.items.data as { items: { letter: { weight: number } } }).items.letter.weight = 0.2;
    expect(resolveConfig(loadContent(changed), { preset: 'p' }).hash).not.toBe(r.hash);
    (changed.catalogs.items.data as { items: { letter: { weight: number } } }).items.letter.weight = 0.1;
  });
  it('names a train template, layout or loot table that does not exist', () => {
    const c = loadContent(content());
    expect(() => resolveConfig(c, { preset: 'p', overrides: { trains: { blank: { engine: 'nope' } } } })).toThrow(/at trains.blank.engine: unknown car template nope/);
    expect(() => resolveConfig(c, { preset: 'p', overrides: { trains: { blank: { layouts: ['engine'] } } } })).toThrow(/trains.blank.layouts.0: engine is a engine, not a blank-car/);
    expect(() => resolveConfig(c, { preset: 'p', overrides: { trains: { blank: { loot: { table: 'gold', density: 1 } } } } })).toThrow(/trains.blank.loot.table: unknown loot table gold/);
    expect(() => resolveConfig(c, { preset: 'p', overrides: { trainMix: { blankTrain: 'ghost' } } })).toThrow(/trainMix.blankTrain: unknown train ghost/);
  });
  it('names a car that uses a cell type the catalog lacks', () => {
    const bad = content();
    const cars = (bad.catalogs.carTemplates.data as { cars: Record<string, { legend: string[] }> }).cars;
    bad.catalogs = { ...bad.catalogs, carTemplates: { ...bad.catalogs.carTemplates, data: { schemaVersion: 1, generatedBy: 't', cars: { ...cars, engine: { ...cars.engine, legend: ['lava'] } } } } };
    expect(() => resolveConfig(loadContent(bad), { preset: 'p' })).toThrow(/carTemplates.engine.legend.0: unknown cell type lava/);
  });
});
