import { z } from 'zod';
import { CarTemplateSchema, CellTypeSchema, ItemSchema, LootTableSchema } from './catalogs';

// Keys carry their unit in the name (Sec, Tiles, PerSec, Deg). The resolve step
// derives tick-based values from those suffixes; see derive.ts.

const positive = z.number().positive();
/** A zoom (0.25 to 3) a stretch lets the iso view zoom out to (G10a). */
const zoomOut = z.number().min(0.25).max(3);
const fraction = z.number().min(0).max(1);
/** One value per heat band: low, mid, high. */
const band = (n: z.ZodNumber) => z.tuple([n, n, n]);

export const GameSchema = z.object({
  schemaVersion: z.literal(1),
  sim: z.object({
    /** Simulation steps per second; every Sec value in this file is turned into ticks at this rate. */
    tickRateHz: z.number().int().positive(),
  }).strict(),
  logging: z.object({
    /** How often the command log writes a state hash line, so a replay can check it stays in step. */
    hashEverySec: positive,
    /** Event allowlist for the events log. */
    events: z.array(z.string()),
  }).strict(),
  player: z.object({
    /** The player's running speed aboard a car (walking is half). */
    speedTilesPerSec: positive,
    /** Crouching aboard (C). */
    crouch: z.object({
      /** The one speed you creep at, as a share of speedTilesPerSec (running; walking is half), whatever the move axes say. */
      speedScale: z.number().gt(0).max(1),
    }).strict(),
  }).strict(),
  commit: z.object({
    /** A free train this close (nearest car body) brings up the commit prompt, and E commits. */
    rangeTiles: positive,
    /** Staying in range of the same train this long commits with no key (the prompt shows a filling bar). Missing or null (`?set=commit.timerSec=null`): only E commits; 0: at once. */
    timerSec: z.number().min(0).nullable().optional(),
    /** Riding this close to the prompted train commits at once. Missing or null: off. */
    closeRangeTiles: positive.nullable().optional(),
    /** During a run that can still switch, another free train in `rangeTiles` gets the same prompt (Tab, timer, close range) to switch to it. */
    promptSwitch: z.boolean(),
    /** The switch prompt's timer, like `timerSec` for committing. Missing or null: only Tab and the close range switch. */
    switchTimerSec: z.number().min(0).nullable().optional(),
    /** Esc while still on the horse ends the run where you are instead of back at the spawn. */
    cancelInPlace: z.boolean(),
    /** Switching the run to another train (Tab) needs it within this distance, nearest car body. */
    switchRangeTiles: positive,
    /** trainSwitch variant group `auto`: during a run, riding closer to another free train in `rangeTiles` moves the run to it. */
    autoSwitch: z.boolean(),
    /** Auto switching needs the other train this much closer than the committed one, so the run does not flip back and forth. */
    autoSwitchMarginTiles: positive,
  }).strict(),
  boarding: z.object({
    /** The boarding meter shows when the horse is this close to a side door of the committed train. */
    rangeTiles: positive,
    /** The horse's speed within this much of the train's counts as matched (the slower, easier meter). */
    speedToleranceTilesPerSec: positive,
    meter: z.object({
      /** One full back and forth while in range but not speed matched: fast, so a mismatched jump is a long shot. */
      sweepPeriodSec: positive,
      /** One full back and forth while in range and speed matched: slower, the intended way on. */
      matchedSweepPeriodSec: positive,
      /** Perfect and good zone widths as fractions of the meter track. */
      zoneWidths: z.tuple([fraction, fraction]),
    }).strict().refine((m) => m.zoneWidths[0] <= m.zoneWidths[1], { message: 'perfect zone must not be wider than good zone', path: ['zoneWidths'] }),
    failure: z.object({
      /** A failed jump stuns you on the horse this long: no steering or throttle. */
      stunSec: z.number().min(0),
      /** Health lost by a failed jump, as a fraction of max. */
      damageFraction: fraction,
      /** The horse's speed is scaled by this when a jump fails, and held there during the stun. */
      horseSpeedScale: fraction,
    }).strict(),
    /**
     * A good landing stumbles: walk speed is scaled for a moment after boarding, and the player
     * staggers `goodStumbleInTiles` in from the door, out in the open. A perfect landing stays in the doorway.
     */
    landing: z.object({
      /** How long the stumble after a good landing lasts. */
      stumbleSec: z.number().min(0),
      /** Walk speed during the stumble, as a share of normal. */
      stumbleSpeedScale: fraction,
      /** How far in from the door a good landing staggers you. */
      goodStumbleInTiles: z.number().min(0),
    }).strict(),
    /**
     * Where a jump from the horse can land (issue #60): side doors; end platforms (`caboose` is only
     * the caboose's rear platform, when the train has one, Devlin PR #65; `train-end` the last car's
     * rear platform whatever it is; `all` every platform but the engine's front); and the
     * side ladders up to the roof (`outside.roof.sideLadder`, needs the roof on). The jump goes to the
     * nearest one on the side you ride. A side ladder only takes the perfect zone with `ladderPerfectOnly`.
     */
    targets: z.object({
      /** Side doors take a jump (off: only the platform and ladder). */
      doors: z.boolean(),
      /** Which end platforms take a jump: `caboose`, `train-end`, `all` or `none`. */
      platforms: z.enum(['none', 'caboose', 'train-end', 'all']),
      /** The side ladder takes a jump. */
      sideLadders: z.boolean(),
    }).strict(),
    /** A jump at a side ladder only lands in the meter's perfect zone (off: the door meter). */
    ladderPerfectOnly: z.boolean(),
    /**
     * Riding beside the train you committed to, you see the guards inside a car who stand in a cone
     * through a side door within `rangeTiles` of the horse: `coneHalfAngleDeg` either side of
     * straight in, up to `sightTiles` deep, with nothing in between. Client only.
     */
    doorPeek: z.object({
      /** See guards through a door while riding beside the train. */
      enabled: z.boolean(),
      /** How close to a door the horse must be. */
      rangeTiles: positive,
      /** How wide the cone through the door is, each side of straight in. */
      coneHalfAngleDeg: z.number().gt(0).max(90),
      /** How deep into the car the cone reaches. */
      sightTiles: positive,
      /** A guard within this many tiles of a side door on your side shows while you ride beside the train (0: off). */
      nearOpeningTiles: z.number().min(0),
    }).strict(),
  }).strict(),
  health: z.object({
    /** Full health; damage values elsewhere are fractions of this. */
    max: positive,
    /**
     * `day` (Devlin, 2026-10-28): one health bar for the whole day; committing doesn't refill it and
     * dying ends the day, starting the next at full health back at the spawn. `run`: refilled at every commit.
     */
    scope: z.enum(['day', 'run']),
  }).strict(),
  /**
   * One outlaw's life (roguelite, 2026-11-12): train < day < life. A life is the save's current
   * outlaw from their first dawn until it ends; then their wanted poster goes on the wall and a new
   * outlaw starts with bank 0 and wanted 0. Practice runs (`wanted.forceLevel`) never touch the life.
   */
  life: z.object({
    /** `day` (as before): dying only ends the day. `permadeath`: dying ends the outlaw's life (preset `roguelite`). */
    mode: z.enum(['day', 'permadeath']),
    // dev-only: dev flag the trainsPerDay and days test choices; bake release behavior.
    /** A stand-in day end before the day clock: once this many runs have ended (not cancelled, retried or practice), dusk ends the day and the next starts at full health. 0 (default): days end by making camp or dying. */
    trainsPerDay: z.number().int().min(0),
    /** Days a life lasts: when the last one ends alive (making camp, or dusk), the outlaw rides off with a poster of their own. 0: no end but death. */
    days: z.number().int().min(0),
    /**
     * Tickets out of the territory (Devlin, 2026-11-12), cheapest first (a list: set it in a preset).
     * At camp, T buys one with banked cash and the outlaw rides off alive: each is an ending of its
     * own, with its name stamped on the poster. Empty: no way out but death (or `days`).
     */
    tickets: z.array(z.object({
      /** Recorded on the poster and in the endings a save has reached. */
      id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase id with dashes'),
      /** Shown when buying, e.g. "Slip away quietly". */
      name: z.string().min(1),
      /** Stamped across the poster, e.g. "SLIPPED AWAY". */
      stamp: z.string().min(1),
      /** Dollars off the bank. */
      price: z.number().min(0),
    }).strict()),
    // dev-only: dev flag seedPerLife and resumeOnReload A/B choices; bake release behavior.
    /** Each new outlaw gets a new map seed (host). False keeps the same seed for every life, for A/B testing. */
    seedPerLife: z.boolean(),
    /** With `permadeath`, the day number, health and trains this day survive a page reload (host), so a reload is not a free heal. */
    resumeOnReload: z.boolean(),
  }).strict(),
  /**
   * G8 day clock (2026-11-12): a budget of daylight for a few trains. Dawn to nightfall takes
   * `lengthSec`; the last `duskSec` of it is dusk, when one free train near you is marked as the day's
   * last train. A run on at nightfall holds the clock until it ends (dusk waits for a robbery). After
   * nightfall nothing new can be committed to, and you have `nightGraceSec` to make camp, or the day
   * ends where you are and `nightLossShare` of the saddlebag is lost.
   */
  day: z.object({
    /** Run the day clock. Off: days end only by making camp, dying or `life.trainsPerDay` (as before). */
    clock: z.boolean(),
    /** Dawn to nightfall, in seconds of play. */
    lengthSec: positive,
    /** How long dusk lasts before nightfall; the last train is marked when it starts. */
    duskSec: z.number().min(0),
    /** After nightfall (and after any run on then ends), seconds to make camp before the day ends anyway. */
    nightGraceSec: z.number().min(0),
    /** Share of the saddlebag's value (and items, rounded up) lost when the grace runs out. */
    nightLossShare: fraction,
    /** The HUD clock's hour at dawn (24 h): the day's `lengthSec` maps onto dawnHour to nightfallHour, for timetables and train tips. */
    dawnHour: z.number().min(0).max(24),
    /** The clock's hour at nightfall (24 h), after dawnHour. */
    nightfallHour: z.number().min(0).max(30),
    /** Client: after making camp, the sun runs through dusk and night to dawn over this many seconds while the game waits. 0: no time-lapse. */
    campTimelapseSec: z.number().min(0),
    /**
     * How much train time a night skips (Devlin, PR #72: when you camp the trains should move on and
     * a new set come by, not wait where they were). Making camp, the stage home and nightfall move
     * every train not in a robbery this far along: on an open line the timetable jumps ahead and the
     * trains on the line are the ones it has there then. 0 leaves the trains where they were.
     */
    nightSkipSec: z.number().min(0),
    /** The last train at dusk: richer and better guarded, tied to the loot multiplier and heat, not the wanted level. */
    lastTrain: z.object({
      /** Mark one at dusk. */
      enabled: z.boolean(),
      /** Loot robbed off it is worth this much more (on top of the wanted bonus). */
      lootMult: z.number().min(1),
      /** Guards it gets beyond its usual count. */
      extraGuards: z.number().int().min(0),
      /** Heat a run on it starts with, so guards and the clock are sharper from the start. */
      startHeat: z.number().min(0),
    }).strict(),
  }).strict(),
  /** The life score on the poster and the top lives (host): banked cash x `cashWeight`, plus `perRobbery` per robbery that took loot, plus `perDay` per day begun. */
  score: z.object({
    /** Points per dollar banked during the life. */
    cashWeight: z.number().min(0),
    /** Points per robbery that got loot off the train. */
    perRobbery: z.number().min(0),
    /** Points per day the outlaw saw. */
    perDay: z.number().min(0),
  }).strict(),
  /** The wanted poster when a life ends (client). */
  poster: z.object({
    /** Show the poster when a life ends; the wall of past posters is always there. */
    show: z.boolean(),
    /** Which list of names and nicknames the outlaw's seeded name comes from. */
    nameSet: z.enum(['western']),
  }).strict(),
  /** Running into a train or blocked ground (water and the map edge never hurt). */
  collision: z.object({
    /** Health lost by a crash into a train car at fullImpactTilesPerSec or harder, as a fraction of max (collisionDamage variant group: 0 turns it off). */
    damageFraction: fraction,
    /** The same for a crash into blocked ground (rocks), kept separate so train hits can hurt more. */
    obstacleDamageFraction: fraction,
    /** Health lost by scraping a train car (any touch below minImpactTilesPerSec), as a fraction of max. Blocked ground never scrapes. */
    scrapeDamageFraction: fraction,
    /** Speed lost against a car or blocked ground from which a touch is a crash; below it a car touch is a scrape and a rock touch is free. */
    minImpactTilesPerSec: z.number().min(0),
    /** Impact at and above which a crash costs the full damageFraction; between the two it scales up from the scrape damage. */
    fullImpactTilesPerSec: z.number().min(0),
    /**
     * Off a run with `health.scope: day` (Devlin, 2026-10-28): a crash only hurts from this impact,
     * then costs what the same crash would on a run; slower touches and scrapes are free.
     */
    offRunMinImpactTilesPerSec: z.number().min(0),
    /** After a crash, further crashes are free for this long, so one crash costs health once. */
    cooldownSec: z.number().min(0),
    /**
     * Whether a crash into blocked ground (rocks, trees, mesas) can kill. Off (Devlin, PR #73
     * playtest: "riding into rocks does not feel like a fair death"), it leaves you at 1 health at
     * worst; train hits and guards still can.
     */
    obstacleCanKill: z.boolean(),
  }).strict().refine((c) => c.fullImpactTilesPerSec >= c.minImpactTilesPerSec, { message: 'full impact must not be below min impact', path: ['fullImpactTilesPerSec'] }),
  /** Playtest conveniences that later phases switch off. */
  playtest: z.object({
    /** R ends the run and puts the player on the horse, stopped, behind the train. */
    quickRetry: z.boolean(),
    /** How far behind the train's last car quick retry places the horse. */
    quickRetryGapTiles: positive,
    /** H raises heat by this much (cause `debug`), so the heat meter and drain can be playtested before loot and guards; 0 turns it off. */
    debugHeatStep: z.number().min(0),
    // dev-only: Dev flag. Playtest knob for the early-caboose odds (PR #65); drop from release presets.
    /** Initial lifetime earned for playtests; non-null runs are practice and do not save. */
    initialLifetimeEarned: z.number().int().min(0).nullable(),
    /**
     * Test setup for being seen from outside (Devlin, PR #36 playtest): the first guard stands on the
     * left ledge of its car and the second on that car's rear platform, both on watch. Preset `roof-edge-test`.
     */
    edgeGuards: z.boolean(),
    /** K, off a run (phase 2 M6b, G56): end the day as death does (full health, day + 1, wanted decay), as a sim command so replays match. */
    endDayKey: z.boolean(),
    /**
     * Start the first run already aboard (Devlin, PR #51 playtest): committed to the first train with
     * guards and standing in the side door of its first guarded car, so guard behaviour can be tried
     * without boarding. Preset `start-aboard`.
     */
    startAboard: z.boolean(),
  }).strict(),
  world: z.object({
    /** How boarding moves the player: `separate` (the only one built) keeps the train's own map apart from the ground; `continuous` is not built yet. */
    mode: z.enum(['separate', 'continuous']),
  }).strict(),
  /** The whistle, the riderless horse and the mount jump (U4; phase 2 M4). */
  extraction: z.object({
    /** Arrival delay [min, max] drawn from the horse stream at each whistle; it sets how far behind the last car the horse starts. */
    arrivalDelaySec: z.tuple([z.number().min(0), z.number().min(0)]).refine(([a, b]) => a <= b, { message: 'min must not be above max' }),
    /** How long the horse paces alongside before it drops back. */
    paceWindowSec: positive,
    /** After the pace window, how long before a whistle works again. */
    rewhistleCooldownSec: z.number().min(0),
    /** The lane the horse rides in, tiles out from the car's side. */
    laneOffsetTiles: positive,
    /** How long the horse drops back after the pace window before it leaves the world. */
    dropBackSec: z.number().min(0),
    /** The horse has arrived when it is this close to its lane point beside the player's car. */
    alongsideRangeTiles: positive,
    /** A mount jump needs the horse this close to the door the player stands at. */
    mountRangeTiles: positive,
    /** The player must be this close to a side door on the horse's side to mount (and for the grace window, G18). */
    doorReachTiles: positive,
    /** The mount meter: one back and forth, and perfect and good zone widths (G24: 3% and 15% at 1.85 s; wider meters were tried in PR #81 and Devlin kept this one). */
    meter: z.object({
      /** One full back and forth of the mount meter. */
      sweepPeriodSec: positive,
      /** Perfect and good zone widths as fractions of the meter track. */
      zoneWidths: z.tuple([fraction, fraction]),
    }).strict().refine((m) => m.zoneWidths[0] <= m.zoneWidths[1], { message: 'perfect zone must not be wider than good zone', path: ['zoneWidths'] }),
    /** mountSpill variant group (G15): what a good mount spills. */
    mountSpill: z.enum(['random', 'heaviest', 'share']),
    /** Under `share`, the share of carried value a good mount loses. */
    spillShare: fraction,
    /** No progress toward the player's car for this long and the HUD says the horse is blocked. */
    stuckSec: positive,
    /** Farther than this from the player's car (off screen at the run zoom), the riderless horse passes through rocks and water so it cannot get stuck; 0 turns that off. */
    passThroughBeyondTiles: z.number().min(0),
    /** A good mount stuns the horse this long (no steering, speed held), as a failed boarding jump does. */
    goodMountStunSec: z.number().min(0),
    /** The pace window only counts down while the horse is within this of its lane point and keeping up, so a horse held up by rocks or the train keeps its window (issues #60, #82). */
    paceClockRangeTiles: positive,
    /** An alongside horse that falls this far behind its lane point is coming again: it gets a fresh pace window when it is back (issue #82). */
    paceResetTiles: positive,
    /** The called horse's top speed on mud, as a share (the ridden horse uses `horse.slowZoneSpeedScale`): 1 keeps it up with the train along a muddy road (issue #82). */
    mudSpeedScale: z.number().gt(0).max(1),
    /** What a stuck horse does on screen (issue #82): `off` (default, Devlin's PR #62 playtest) keeps pushing and replanning where it is; `reroute` backs off a few tiles first. Either way the HUD asks you to whistle from the other side. */
    unstick: z.enum(['reroute', 'off']),
  }).strict(),
  /**
   * Overrides for the procedural map generator (`?map=gen`), merged over base/map-gen.json and checked
   * by MapGenSchema when a map is generated. Absent unless a run sets one, so other runs keep their hash.
   */
  mapGen: z.record(z.unknown()).optional(),
  countdown: z.object({
    /** The run's clock (phase 2). Off, a run never expires. */
    enabled: z.boolean(),
    /** U1: the run and countdown start when the player commits to a train. */
    startsAt: z.enum(['commit', 'boarding']),
    /** Multiplies every train's countdown.baseSec: run length is a plain value (U7, G22); the medium-run preset sets 4. */
    scale: positive,
    /** U3: how long expiry waits while the player is already escaping (horse alongside, near a door on its side). */
    graceSec: z.number().min(0),
    /**
     * trainClock variant group (G6). `fixed-countdown`: the train's baseSec x scale clock, draining
     * one second a second. `next-town`: on an open line, the clock is the committed train's time to
     * reach the next town, and the run ends as expired in that town.
     * Loops have no towns, so they always use the fixed countdown. Heat never changes either clock (M6b, G34).
     */
    trainClock: z.enum(['fixed-countdown', 'next-town']),
    /** Before G6 (PR #34): `town` is trainClock `next-town` and `fixed` is `fixed-countdown`. Kept so older logs replay; it wins over trainClock when set. */
    lineClock: z.enum(['town', 'fixed']).optional(),
    /**
     * The next-town clock near a town (Devlin, PR #69: a 6-car train's tail can still be in the
     * approach flats after its engine is past the town). `from`: measure from the `engine` or the
     * `last-car` (the town stays the target until the last car reaches it). A town closer than
     * `minSec` is `skip`ped (the clock runs to the town after it) or commit is `refuse`d until the
     * train is past it. Absent: engine, 30 s, skip (as G6 shipped, so older logs replay).
     */
    townClock: z.object({
      /** Off: the clock works as G6 shipped (engine, 30 s, skip). The one switch for this stopgap until lawmen board in towns. */
      enabled: z.boolean(),
      /** Measure the time to the town from the `engine` or the back of the `last-car`. */
      from: z.enum(['engine', 'last-car']),
      /** A town closer than this (from where `from` measures) is skipped or refuses commit. */
      minSec: z.number().min(0),
      /** `skip`: the clock runs to the town after it. `refuse`: commit and Tab switch are refused until the train is past. */
      near: z.enum(['skip', 'refuse']),
    }).strict().optional(),
  }).strict(),
  /**
   * Heat 0 to maxHeat: the record of this robbery (phase 2 M6b). It only rises within a run, never
   * changes the clock, drives the guards by band (`ai.heatGuards`) and is the chance of +1 wanted at
   * the run's end (`wanted.perHeatRoll`). Every gain goes through raiseHeat with one of these sources.
   */
  /**
   * Town law (thread "Rethink train length versus towns", Devlin 2026-12-11). On an open line, a town
   * has limits from `limitsBeforeTiles` before its platform to `limitsAfterTiles` past it (the far
   * sign). Trains slow to `yardSpeedTilesPerSec` from the near sign until the engine is `yardTailTiles`
   * past the far one, so the whole train crosses town slowly. Reaching a town no longer ends the run:
   * lawmen waiting on the platform step onto the cars as they roll past and walk back through the
   * train like guards, then step off at the far sign. A run that is still aboard carries on, and the
   * clock runs to the next town. Off (or absent): towns end the run as G6 shipped.
   */
  townLaw: z.object({
    /** Off: towns end the run as G6 shipped (no yard speed, no lawmen). */
    enabled: z.boolean(),
    /** Where a town's limits begin, tiles before its platform (the near sign): trains slow from here, and committing from here is witnessed. */
    limitsBeforeTiles: z.number().min(0),
    /** Where they end, tiles past the platform (the far sign): lawmen step off here, so the sweep ends inside the town. */
    limitsAfterTiles: z.number().min(0),
    /** How far past the far sign the engine runs at yard speed: about a train's length, so its last car is slow through town too. */
    yardTailTiles: z.number().min(0),
    /** Train speed inside the limits, tiles/s (a train already slower keeps its own). */
    yardSpeedTilesPerSec: positive,
    /** Tiles a train takes to ease down to yard speed before the near sign, and back up after the yard (Devlin, PR #92: no sudden drop). 0: an instant change. */
    easeTiles: z.number().min(0).optional(),
    /** How fast lawmen walk back through the train, tiles/s (Devlin, PR #92: 1.75). Absent: the guards' patrol pace. */
    walkTilesPerSec: positive.optional(),
    /**
     * Seconds out on a platform, the coupling, a ledge or a roof of a car inside a town's limits
     * before the lawmen aboard notice you and come after you (Devlin, PR #92: too easy to dodge them
     * outside). Long enough to cross a coupling. Absent: they only see you as guards do.
     */
    outsideSeenSec: z.number().min(0).optional(),
    /**
     * The quiet window (Devlin, PR #92 round 4): seconds each town stays empty after a train has
     * cleared it (engine `yardTailTiles` past the far sign) before the next engine reaches the near
     * sign. The shared timetable spaces trains out to keep it, so it is the same for every player.
     * Absent or 0: only the train gap spaces them.
     */
    quietAfterSec: z.number().min(0).optional(),
    /**
     * Where lawmen step on, one per entry, as a share along the train's guarded cars (0: the first,
     * 0.5: the middle). Each waits on the platform and steps onto that car as it rolls past.
     */
    boardAt: z.array(fraction),
    /** More lawmen per heat band (low / mid / high), the same way: Devlin's extra lawman at car 5 when heat is high. */
    boardAtByHeatBand: z.tuple([z.array(fraction), z.array(fraction), z.array(fraction)]),
    /**
     * Lawmen per heat band (low / mid / high) who step onto the last car with an inside (the
     * caboose) as it passes the platform and walk FORWARD toward the engine, so the sweep closes from
     * both ends (Devlin, PR #92 round 4: an extra lawman walking back from the middle added little).
     * Absent: none.
     */
    fromBackByHeatBand: z.tuple([z.number().int().min(0), z.number().int().min(0), z.number().int().min(0)]).optional(),
    /** A lawman's pause at each car's stop as it walks back, seconds. */
    pauseSec: z.number().min(0),
    /** A lawman who catches you ends the run as `caught`; false: thrown off like a guard's catch. */
    catchEndsRun: z.boolean(),
    /**
     * Committing while any car of the train is inside a town's limits: the town sees you, and the
     * run's heat starts at `heatShare` of maxHeat (Devlin: the low band full). 0 turns it off.
     */
    witness: z.object({
      /** The heat a witnessed run starts with, as a share of maxHeat (0.3334: the low band full). 0: boarding in town is not witnessed. */
      heatShare: fraction,
    }).strict(),
    /** Inside a town's limits the commit prompt waits for E: no timer, no close-range commit. */
    promptOnlyInLimits: z.boolean(),
  }).strict().optional(),
  heat: z.object({
    /** The top of the heat meter; heat gains stop here. */
    maxHeat: positive,
    /**
     * Where the low / mid / high bands meet, as shares of maxHeat (G52): below the first is low,
     * below the second mid, else high. The guards and the HUD's meter both read them.
     */
    bandEdgeShares: z.tuple([fraction, fraction]).refine(([a, b]) => a <= b, { message: 'band edges must not go down' }),
    /** Heat added per event. */
    sources: z.object({
      /** Heat per shot fired (no guns until phase 3). */
      shotFired: z.number().min(0),
      /** Heat when a guard goes alert and raises the alarm. */
      alarmRaised: z.number().min(0),
      /** Heat when a guard first notices the player (goes suspicious). */
      playerSpotted: z.number().min(0),
      /** Heat per guard or player killed (no combat until phase 3). */
      actorKilled: z.number().min(0),
      /** Heat per loot item taken, for an item without its own `heat` (items.json). */
      lootTaken: z.number().min(0),
    }).strict(),
    /** Multiplies each item's own `heat` (or `sources.lootTaken` for an item without one) when it is taken: 1.5 in the heat-harsh preset. */
    lootHeatScale: z.number().min(0),
    /** Heat from which guards resist boarding once combat exists (G30); null or absent is off. A hook only in phase 2. */
    boardingResistanceAt: z.number().min(0).nullable().optional(),
  }).strict(),
  loot: z.object({
    /** Loot density is each train's loot.density x densityScale (U7): 2 fills twice as many slots. */
    densityScale: positive,
    /**
     * Where a train's prizes (strongbox, mail sack) go (core loop PR, Devlin 2026-11-10: good loot is
     * too easy): `any` slot that fits, or `guarded`, a fitting slot in the car with the most guards
     * (then any car with a guard, then anywhere). `guarded` places the guards before the loot.
     */
    prizePlacement: z.enum(['any', 'guarded']),
    /** Searching a prize (an item of category `prize`) is slower and louder than other loot. */
    prize: z.object({
      /** A prize's search time is its own time times this (1 = as before; 2.7 makes the strongbox about 6 s). */
      searchTimeScale: positive,
      /** How far searching a prize carries, crouched or not (ai.noise.searchRadiusTiles when that is further). */
      searchNoiseTiles: z.number().min(0),
    }).strict(),
  }).strict(),
  trains: z.record(z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase id with dashes'), z.object({
    /** Shown on the HUD and the off-screen arrows. */
    name: z.string(),
    /** Route id in the map the train runs on. */
    route: z.string(),
    /** The train's steady speed along its route. */
    speedTilesPerSec: positive,
    /** Template of the engine at the front. */
    engine: z.string(),
    /** The car type between engine and caboose; run generation picks a layout of that type for each car. */
    carType: z.string(),
    /** How many cars of `carType` (a plain value: the long-train preset sets 6). */
    carCount: z.number().int().min(0),
    /** Only pick from these layouts of `carType` (the doors-both-sides preset); all layouts of the type when absent. */
    layouts: z.array(z.string()).min(1).optional(),
    /** Template of the last car, if any. */
    caboose: z.string().optional(),
    /** The share of newly spawned trains with a caboose; fixed for each train. Always when absent. */
    cabooseShare: fraction.optional(),
    /**
     * Cabooses are common early on and rarer as the outlaw grows (Devlin, PR #74 playtest): with no
     * loot earned yet the share is `share`, falling in a straight line to `cabooseShare` at `untilEarned`
     * dollars earned this life (lifetime earned since `lifeEarnedAtStart`: the host sets it from the
     * life record and the sim resets it when a life ends; Devlin 2026-12-16).
     */
    cabooseEarly: z.object({
      /** The caboose share with nothing earned yet. */
      share: fraction,
      /** Dollars earned by which the share has fallen to `cabooseShare`. */
      untilEarned: positive,
    }).strict().optional(),
    /**
     * After picking layouts, make sure the train can be boarded: `both` swaps in layouts until each
     * side has at least one side door, `one` until any side has one, `off` leaves the picks alone.
     */
    requireSideDoors: z.enum(['both', 'one', 'off']),
    /** At most this many cars get side doors: extra door cars swap to doorless layouts (long trains). */
    maxSideDoorCars: z.number().int().min(0).optional(),
    countdown: z.object({
      /** The run's clock on this train before countdown.scale and heat (open lines use the time to the next town instead). */
      baseSec: positive,
    }).strict(),
    loot: z.object({
      /** Loot table (from loot-tables.json) the train's loot is drawn from. */
      table: z.string(),
      /** The share of each car's eligible loot slots filled (times loot.densityScale, at most all of them). */
      density: fraction,
    }).strict().optional(),
    /** Guards placed on the layouts' guard spawns at commit (at most one per spawn). At wanted level 0: `base` plus `perCar` for each car with guard spawns, rounded. */
    guards: z.object({
      /** Guards on every train of this type, however long. */
      base: z.number().int().min(0).optional(),
      /** Extra guards per car with guard spawns, rounded (Devlin 2026-10-17: about 2 per 3 cars to start). */
      perCar: z.number().min(0).optional(),
      /** Extra guards on this train per wanted level, rounded, on top of `wanted.guardBonus` (phase 2 M5). */
      perWantedLevel: z.number().min(0).optional(),
      /**
       * The chance one of the train's guards stands in the caboose instead (Devlin PR #65: "guards in the
       * caboose sometimes"). Caboose guard spawns are only used this way, and the caboose never adds to `perCar`.
       */
      cabooseChance: fraction.optional(),
      /** This train type's own mix of guards walking between cars, over `ai.rounds` (any of the three). */
      rounds: z.object({
        /** Share of patrolling guards that walk rounds to the next cars. */
        share: z.number().min(0).max(1),
        /** How many cars either side their rounds go. */
        reachCars: z.number().int().min(0),
        /** Chance this train has one walker, a guard who walks every guarded car end to end. */
        walkerChance: z.number().min(0).max(1),
      }).partial().strict().optional(),
    }).strict().optional(),
    /** Train verbs the train uses (M2: search). */
    verbs: z.array(z.enum(['search'])),
  }).strict()).refine((t) => Object.keys(t).length > 0, { message: 'at least one train' }),
  /**
   * Which trains run on the map (trainMix variant group). `map` uses the map's own trains, or one
   * `mailTrain` when the map lists none; the other modes take the map's train slots (or
   * `trainCount` slots spread along the mail train's route) and make about `blankShare` of them
   * `blankTrain`, keeping at least one mail train.
   */
  trainMix: z.object({
    /** `map`: the map's own trains; `all-mail`, `mixed`, `mostly-blank`: every slot a mail train, about half blank, or most blank. */
    mode: z.enum(['map', 'all-mail', 'mixed', 'mostly-blank']),
    /** Train id (from `trains`) that carries loot. */
    mailTrain: z.string(),
    /** Train id with nothing worth taking. */
    blankTrain: z.string(),
    /** How many train slots when the map lists none. */
    trainCount: z.number().int().positive(),
    /** About this share of the slots become blank trains (at least one mail train stays). */
    blankShare: fraction,
  }).strict(),
  /** Carrying (lootCarry variant group switches the two flags): a hard limit and a weight slowdown. */
  carry: z.object({
    /** Refuse pickups over maxWeight or maxItems. */
    limitEnabled: z.boolean(),
    /** Walk slower as carried weight goes up from slowdownFromWeight. */
    slowdownEnabled: z.boolean(),
    /** Weight units; a pickup that would go over is refused while the limit is on. */
    maxWeight: positive,
    /** Items; a pickup that would go over is refused while the limit is on. */
    maxItems: z.number().int().positive(),
    /** Walking slows from this weight, linearly down to minSpeedScale at maxWeight. */
    slowdownFromWeight: z.number().min(0),
    /** Walk speed at maxWeight, as a share of normal. */
    minSpeedScale: z.number().gt(0).max(1),
    /** Carrying any prize (category `prize`) also scales walking by this, on top of the weight slowdown (1 = off). */
    prizeSpeedScale: z.number().gt(0).max(1),
  }).strict().refine((c) => c.slowdownFromWeight <= c.maxWeight, { message: 'slowdown must start at or below the max', path: ['slowdownFromWeight'] }),
  verbs: z.object({
    /** Hold E on a loot slot for searchTimeSec (or the item's own searchTimeSec) x timeScale to take what is there. */
    search: z.object({
      /** How long a search takes when the item does not set its own time. */
      searchTimeSec: positive,
      /** Holding E on a hidden stash this long (x timeScale) reveals its item, which is then searched like visible loot. */
      hiddenSearchTimeSec: positive,
      /** Scales every search time (the slow-search preset sets 2.5). */
      timeScale: positive,
      /** Walk speed while searching, as a share of normal. */
      walkSpeedScale: fraction,
      /** Moving this far from the slot cancels the search and loses its progress. */
      cancelRangeTiles: positive,
      /** How close to a slot pressing E starts searching it. */
      reachTiles: positive,
      /** Fill loot slots tagged hidden (on by default since the M2 playtest, so a stash can be missed). */
      hiddenLoot: z.boolean(),
    }).strict(),
    /**
     * Click aboard: throw a rock at the mouse (core loop PR). It lands up to rangeTiles away,
     * stopped by walls (and furniture unless overFurniture), and every guard not already alert within noiseRadiusTiles of where it lands
     * turns suspicious and goes to look there for at least checkSec.
     */
    throw: z.object({
      /** Rocks per run (0 turns throwing off). */
      perRun: z.number().int().min(0),
      /** How far a rock flies before it drops. */
      rangeTiles: positive,
      /** Guards this close to where it lands hear it. */
      noiseRadiusTiles: z.number().min(0),
      /** A guard that heard it searches there at least this long before it can calm down. */
      checkSec: z.number().min(0),
      /** The rock flies over crates and barrels (Devlin, PR #68 playtest); only walls, windows and shut doors stop it. Off, anything you can't walk through stops it. */
      overFurniture: z.boolean(),
    }).strict(),
  }).strict(),
  /**
   * The combat test (a spike pulled forward from Phase 3, preset combat-test): the player's revolver
   * aboard, and mail train guards who shoot back once `combat.guards` says they may. Off in base, so
   * the default game is unchanged.
   */
  // dev-only: merge (combat test switch; combat becomes a mechanic or is dropped after the test)
  combat: z.object({
    /** The whole feature: the revolver aboard and guards who shoot back. Off, a click throws a rock as before. */
    enabled: z.boolean(),
    /** The player's revolver: picked on the item wheel (T aboard), a click fires at the mouse, Y reloads early. */
    player: z.object({
      /** What is in hand at the start of a robbery: the rocks (a click throws, as with combat off), empty hands or the revolver. */
      startHand: z.enum(['rock', 'hands', 'revolver']),
      /** Rounds in the cylinder. */
      rounds: z.number().int().positive(),
      /** Spare rounds carried into each robbery for reloads; null is unlimited (Devlin, PR #109: limited ammo). */
      spareRounds: z.number().int().min(0).nullable(),
      /** How long drawing the revolver takes (picking it on the wheel) before it can fire; putting it away is instant. */
      drawSec: z.number().min(0),
      /** The least time between two shots. */
      shotGapSec: z.number().min(0),
      /** How long a reload takes; it starts on its own when the cylinder is empty. */
      reloadSec: z.number().min(0),
      /** How far off the aim a shot can go, as a whole cone width in degrees, walking or standing. */
      spreadDeg: z.number().min(0).max(90),
      /** The same while running (Shift). */
      runSpreadDeg: z.number().min(0).max(90),
    }).strict(),
    /** Every shot, the player's and the guards'. */
    shot: z.object({
      /** How fast a shot flies. */
      speedTilesPerSec: positive,
      /** How far a shot flies before it drops. */
      rangeTiles: positive,
      /** Every guard within this many tiles of the shooter hears a player's shot and goes alert. */
      hearTiles: z.number().min(0),
      /** What a player's shot does to the guards on the train beyond `hearTiles` (Devlin, PR #109). */
      restOfTrain: z.object({
        /** They remember you, as an alerted guard does: the red eye, and `ai.guardMemory`'s wider sight and hearing. Needs `ai.guardMemory.enabled`. */
        remember: z.boolean(),
        /** Whether they also come: `none` (stay at their posts), `suspicious` (the ear shows and they search where it was fired) or `alert` (as if close by). */
        respond: z.enum(['none', 'suspicious', 'alert']),
      }).strict(),
      /** How close a shot passes to someone to hit them. */
      hitRadiusTiles: positive,
    }).strict(),
    /** Guards: when they draw, how they shoot, and what a hit on them does. */
    guards: z.object({
      /** A guard who sees you with the revolver in hand goes alert at once (no suspicious step). */
      alertOnDrawnGun: z.boolean(),
      /** Hits that knock a guard out for the rest of the robbery. */
      hitPoints: z.number().int().positive(),
      /** Guards draw once heat reaches this band (0 low, 1 mid, 2 high); null: never because of heat. */
      atHeatBand: z.number().int().min(0).max(2).nullable(),
      /** Guards draw once the player has fired this robbery. */
      afterPlayerFires: z.boolean(),
      /** An alert guard that may shoot fires at a player it sees within this range. */
      rangeTiles: positive,
      /** How long a guard stands and aims, its red aim line showing, before it fires: the warning to duck. */
      aimSec: z.number().min(0),
      /** After a shot, how long a guard goes on chasing before it can aim again. */
      cooldownSec: z.number().min(0),
      /** Day health a guard's hit takes off (health.max is 100). Hits are spaced by collision.cooldownSec. */
      damage: z.number().min(0),
      /** How far off a guard's shot can go, as a whole cone width in degrees. */
      spreadDeg: z.number().min(0).max(90),
    }).strict(),
  }).strict(),
  /** HUD options that presets may set. */
  hud: z.object({
    /** Show train names on the off-screen arrows. */
    showTrainNames: z.boolean(),
    /** On an open line, show when the next train is due at the next town under the clock (G6; off since Devlin's PR #47 playtest: not useful yet). */
    showTownEta: z.boolean(),
    /** How long the loot total shows in the top right after you get off the train with loot (Devlin, PR #36). */
    lootTotalSec: z.number().min(0),
    /** Seconds the end-of-run summary waits after the run ends, so the landing, LOST LOOT and banked notices can be read first (issue #79); 0 shows it at once. */
    summaryDelaySec: z.number().min(0),
    /** How long the LOST LOOT text stays over the rider after a good mount spill or a throw off (issue #79; was 2 s). */
    lostLootSec: z.number().min(0),
    /**
     * Seeing past your car (Devlin, PR #68 playtest: guards in the next car saw you before you could
     * see them). Inside a car (or on an end platform or the coupling) within rangeTiles of an end with a clear line through the end doors,
     * the near part of the next car is drawn open (no loot) out to rangeTiles from you, with the guards
     * in it and their cones; guards' cones alone show from coneMarginTiles past their reach. With matchGuardSight, a guard in another car shows (through the
     * doorways, nothing in between) as far away as it could see you: its sight range with the heat
     * band and memory bonuses, never less than ai.sight.rangeTiles.
     */
    peekNextCar: z.object({
      /** Near an end door, the near part of the next car opens up and its guards show. */
      enabled: z.boolean(),
      /** How far from you the peek reaches into the next car (about a rock throw). */
      rangeTiles: z.number().min(0),
      /** A guard's cone shows through walls and roof while it is within its sight range plus this many tiles of you, so you see it coming (0 never). */
      coneMarginTiles: z.number().min(0),
      /** A guard in another car shows as far away as it could see you (its heat and memory sight bonuses included). */
      matchGuardSight: z.boolean(),
    }).strict(),
    /**
     * Stretches of an open line (G10a): entering one shows its name as a banner for
     * `stretchBannerSec` (0 never). `stretchZoom` sets how the camera reads the land's sightlines:
     * `off` keeps one zoom range everywhere; `cap` limits how far you can zoom out to the stretch
     * profile's `stretchZoomOut` (open flats wide, timber close), easing in over
     * `stretchZoomEaseSec` as it tightens; `auto` also moves the zoom itself to that value off the
     * train. Client only.
     */
    stretchBannerSec: z.number().min(0),
    /** Draw a sign with the stretch's name where each stretch begins (Devlin, PR #69: a setting to remove them). */
    stretchSigns: z.boolean(),
    /** off, cap or auto: how a stretch limits the zoom (see above). */
    stretchZoom: z.enum(['off', 'cap', 'auto']),
    /** The furthest zoom out (smaller is wider) per stretch profile id; a profile not listed has no limit. */
    stretchZoomOut: z.object({
      /** Open flats: long sightlines, so you can zoom out furthest. */
      flats: zoomOut,
      /** Broken country. */
      broken: zoomOut,
      /** Timber: trees close round you, so the view stays close. */
      timber: zoomOut,
      /** River valleys. */
      river: zoomOut,
      /** Mesa country. */
      mesa: zoomOut,
    }).partial().catchall(zoomOut),
    /** Seconds the view takes to ease in when a stretch's zoom limit tightens. */
    stretchZoomEaseSec: z.number().min(0),
  }).strict(),
  /** Camera options (client only). */
  camera: z.object({
    /** Farthest zoom only when standing still (Devlin, PR #83; on by default after his playtest): once the horse moves faster than `stillTilesPerSec`, the view eases in to `ridingMinZoom` and the zoom keys stop there; it stays there when you stop, and you zoom back out by hand to scout. */
    scoutZoomOnlyStill: z.boolean(),
    /** The farthest zoom while riding, with scoutZoomOnlyStill on. */
    ridingMinZoom: positive,
    /** Below this horse speed, in tiles per second, counts as standing still for scoutZoomOnlyStill. */
    stillTilesPerSec: z.number().min(0),
  }).strict(),
  /**
   * Placeholder sound levels (client only; U still mutes). Volumes scale each sound's normal level
   * (1 = as before, 0 = silent); `tickVolume` multiplies `volume` for the countdown ticks. The
   * countdown ticks every `tickEverySec` countdown seconds, then every `finalTickEverySec` in the
   * last `finalCountdownSec` (Devlin, 2026-10-19). Any of the three at 0 turns that part off.
   */
  audio: z.object({
    /** Master volume for every sound (1 = normal, 0 = silent). */
    volume: z.number().min(0),
    /** Countdown tick loudness, times `volume`. */
    tickVolume: z.number().min(0),
    /** The countdown ticks every this many countdown seconds (0: no regular ticks). */
    tickEverySec: z.number().min(0),
    /** The last this many countdown seconds tick faster (0: no final ticks). */
    finalCountdownSec: z.number().min(0),
    /** Tick spacing in the final countdown. */
    finalTickEverySec: z.number().min(0),
  }).strict(),
  /**
   * Warning that a train is about to come into view (client only; U still mutes): a low rumble
   * that grows as an off-screen train closes on the edge of the view, one distant whistle when it
   * is close, and a soft glow on the screen edge where it will come in (Devlin, 2026-12-11).
   */
  trainApproach: z.object({
    /** Play the rumble and whistle (false: no sound, the glow alone if it is on). */
    sound: z.boolean(),
    /** Rumble and whistle loudness at the edge of the view, times `audio.volume` (1 = normal). */
    volume: z.number().min(0),
    /** The rumble's own loudness, times `volume` (0: no rumble, whistle only). */
    rumbleVolume: z.number().min(0),
    /** The whistle's own loudness, times `volume` (0: silent, like `whistle` false). */
    whistleVolume: z.number().min(0),
    /** A train closing on the view starts to rumble this many tiles beyond the screen edge. */
    triggerTiles: positive,
    /** Sound the distant whistle on the way in (at each of `whistleTiles`). */
    whistle: z.boolean(),
    /** The whistle sounds once as the train passes each of these distances beyond the screen edge, in tiles (Devlin, PR #91 playtest, issue #93: at 60 and 15). Independent of `triggerTiles`, e.g. [250,18] whistles long before the rumble. */
    whistleTiles: z.array(z.number().min(0)),
    /** The glow on the screen edge where a train will come in (Devlin, PR #91). */
    edgeGlow: z.object({
      /** Show the glow (off by default after Devlin's first PR #91 playtest). */
      enabled: z.boolean(),
      /** The glow starts this many tiles beyond the screen edge and grows as the train nears. */
      startTiles: positive,
      /** The glow's look where it starts (`startTiles` out); it blends into `near` as the train closes in (Devlin, PR #91). */
      far: z.object({
        /** Glow size where it starts (1 = about 200 px along the edge, 40 px deep). */
        scale: z.number().min(0),
        /** Glow opacity where it starts (1 = normal; 2 to 3 is near solid). */
        opacity: z.number().min(0),
        /** Pulses per second where it starts (0: steady). */
        pulseHz: z.number().min(0),
      }).strict(),
      /** The glow's look with the train at the screen edge. */
      near: z.object({
        /** Glow size at the screen edge (1 = about 200 px along the edge, 40 px deep). */
        scale: z.number().min(0),
        /** Glow opacity at the screen edge (1 = normal; 2 to 3 is near solid). */
        opacity: z.number().min(0),
        /** Pulses per second at the screen edge (0: steady). */
        pulseHz: z.number().min(0),
      }).strict(),
    }).strict(),
    /** Seconds the rumble takes to ease down to `onScreenVolume` after the train comes on screen (0: at once). */
    holdSec: z.number().min(0),
    /** A train on screen keeps rumbling at this share of `volume` (Devlin, PR #91: 15%; 0: silent once it is in view). */
    onScreenVolume: z.number().min(0),
  }).strict(),
  /** Catalogs merged in from cell-types.json, items.json, loot-tables.json and car-templates.json. */
  cellTypes: z.array(CellTypeSchema).min(1),
  items: z.record(ItemSchema),
  lootTables: z.record(LootTableSchema),
  carTemplates: z.record(CarTemplateSchema),
  /**
   * Wanted level (phase 2 M5, U11): 0 to `maxLevel`, read only when a run is generated. Each level
   * adds `guardBonus[level]` guards to every train (the last entry covers higher levels), plus the
   * train's `guards.perWantedLevel` x level. `forceLevel` (preset or `?wanted=`) sets the level a run
   * uses; such runs are practice and save nothing (G8, G9). Null or absent: the saved level.
   */
  wanted: z.object({
    /** The highest wanted level. */
    maxLevel: z.number().int().min(0),
    /** Extra guards on every train at each wanted level, from level 0 (a list: set it in a preset). */
    guardBonus: z.array(z.number().int().min(0)).min(1),
    /** Play every run at this wanted level as practice, saving nothing; null: the saved level. */
    forceLevel: z.number().int().min(0).nullable().optional(),
    /** Wanted levels each guard throw-off adds at the end of the run, whatever the outcome (Devlin, PR #46 playtest). */
    perThrowOff: z.number().int().min(0),
    /** Each wanted level the run was robbed at raises its loot by this share: 0.25 is x1.5 at two stars (stakes PR). */
    lootBonusPerLevel: z.number().min(0),
    /** Wanted levels a heat roll that hits adds: at a run's end, heat as a share of maxHeat is the chance (G35, outcomePolicy.<outcome>.heatRoll). */
    perHeatRoll: z.number().int().min(0),
    /**
     * Off (Devlin, PR #58 playtest): a run that already gains wanted (caught, thrown off, expired)
     * doesn't roll heat on top, so that wanted is the only wanted it gains. On: the roll adds to it.
     */
    heatRollStacks: z.boolean(),
    /**
     * How wanted comes down at each new day (G36, G46; experiment 6): `none`, `per-day` (by
     * `decayPerDay` every day) or `per-quiet-day` (only after a day where no run added wanted).
     */
    decay: z.enum(['none', 'per-day', 'per-quiet-day']),
    /** Wanted levels taken off at each new day the decay rule applies to. */
    decayPerDay: z.number().int().min(0),
    /**
     * With `forceLevel` set: the forced level is only where the session starts, and outcomes, heat
     * rolls and decay move it for the rest of the session, still saving nothing (experiment 6).
     * Off: every run uses `forceLevel` as it is.
     */
    practiceMoves: z.boolean(),
  }).strict().refine((w) => w.forceLevel == null || w.forceLevel <= w.maxLevel, { message: 'forceLevel must not be above maxLevel', path: ['forceLevel'] }),
  outcomePolicy: z.object({
    /** Dying (health 0). */
    died: z.object({
      /** Bank the loot carried when you die. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) by dying. */
      wantedDelta: z.number().int(),
      /** The share of the bank a death takes. */
      bankLossFraction: fraction,
      /** Roll heat for +`wanted.perHeatRoll` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
      /** Persistent fields a death wipes (roguelike presets). */
      reset: z.array(z.enum(['wantedLevel', 'bank', 'lifetimeEarned', 'upgrades'])),
    }).strict(),
    /** Esc on the horse before boarding. */
    cancelled: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +`wanted.perHeatRoll` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** The countdown ran out with you still aboard. */
    expired: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +`wanted.perHeatRoll` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** Got off on the horse the whistle brought. */
    extracted: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +`wanted.perHeatRoll` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** F on the horse mid-run (Devlin, 2026-10-19). */
    cashedOut: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +`wanted.perHeatRoll` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
    /** A guard threw you off and the doors shut behind you (Devlin, PR #46 playtest): the run ends there. The throw's own wanted level is `wanted.perThrowOff`. */
    caught: z.object({
      /** Bank the loot carried when the run ends this way. */
      bankRunLoot: z.boolean(),
      /** Wanted levels added (or taken off, if negative) when the run ends this way. */
      wantedDelta: z.number().int(),
      /** Roll heat for +`wanted.perHeatRoll` wanted when the run ends this way (M6b). */
      heatRoll: z.boolean(),
    }).strict(),
  }).strict(),
  /**
   * F on the horse during a run (after a guard throws you off) ends the run and banks what you
   * carry (Devlin, 2026-10-19). Doors: with `closeDoors` a cash-out shuts that train's doors, and
   * with `closeDoorsOnThrownOff` being thrown off by a guard does (Devlin, 2026-10-20), so you
   * cannot board it again: cash out or Tab to another train. A shut train cannot be boarded,
   * committed or switched to for `doorsReopenSec` (0: for the rest of the session).
   */
  /**
   * Making camp (stakes PR, Devlin 2026-11-12). With `atCamp`, a run that would bank its loot
   * (extracted, cashed out, caught) puts it in your saddlebag instead. Hold C on a stopped horse with
   * no run on for `campHoldSec` to make camp where you are: it ends the day and (with `campStash`)
   * moves the saddlebag into the stash for a supplies fee, or else banks it. At a town the same hold
   * takes the stage home (`stageHome`), which banks the saddlebag and the stash.
   * You must be `campDistanceTiles` plus `campDistancePerWantedTiles` per wanted level off the line
   * (times `coverDistanceScale` in cover), and the train you robbed must not see you. Until you camp,
   * dying loses the saddlebag and each hard crash spills `crashSpillShare` of it. Off: loot banks at the run's end.
   */
  bank: z.object({
    /** Loot banks only when you make camp; off, it banks the moment the run ends. */
    atCamp: z.boolean(),
    /** How long C is held on a stopped horse to make camp. */
    campHoldSec: z.number().min(0),
    /** The horse counts as stopped for camping at this speed or slower. */
    campStopSpeedTilesPerSec: z.number().min(0),
    /** Riding this far from where you made camp breaks camp. */
    campLeaveTiles: positive,
    /** How far off the line (any track) you must be to make camp at wanted level 0. */
    campDistanceTiles: z.number().min(0),
    /** Extra distance off the line per wanted level (a bounty will replace this later). */
    campDistancePerWantedTiles: z.number().min(0),
    /** In cover the distance needed is scaled by this. */
    coverDistanceScale: fraction,
    /** Cover: blocked tiles (timber, rocks, canyon walls, mesas) counted within this radius... */
    coverRadiusTiles: z.number().int().min(1),
    /** ...at least this many of them. */
    coverMinTiles: z.number().int().min(1),
    /** Camp needs firm ground: no water, deep water or mud within this radius (0 checks only the tile you stand on). */
    campGroundRadiusTiles: z.number().int().min(0),
    /** The train you robbed sees you within this distance (not in cover), and you cannot make camp. */
    trainSightTiles: z.number().min(0),
    /** Share of the saddlebag's value (and items, rounded up) each hard riding crash spills. */
    crashSpillShare: fraction,
    /** Only a crash this hard or harder (speed lost, tiles/s) spills the saddlebag; softer knocks keep it. */
    crashSpillMinImpactTilesPerSec: z.number().min(0),
    /**
     * Making camp moves the saddlebag into the stash instead of banking it (Devlin, 2026-12-13,
     * camping doc rule 1): the stash is safe from crashes and throw-offs but lost if you die, and
     * banks only when you take the stage home from a town. Off: making camp banks, as before. On a
     * map with no towns there is no stage, so making camp banks the stash too.
     */
    campStash: z.boolean(),
    /** Supplies for a night at camp, paid out of the stash (all of it, if the stash is short). */
    campFee: z.number().min(0),
    /** Extra supplies fee per wanted level (a bounty will replace this later). */
    campFeePerWanted: z.number().min(0),
    /** The supplies fee is at most this share of the saddlebag you camp with (Devlin, #72 playtest: up to 25%). An empty saddlebag camps free. 1: no cap below the whole bag. */
    campFeeMaxShare: z.number().min(0).max(1),
    /** Making camp refills health (the old rule). Off (camping doc rule 2): health carries into the next day. */
    campHeals: z.boolean(),
    /**
     * Hold C on a stopped horse at a town to take the stage home (camping doc rule 3; a stand-in
     * until towns get a station building): banks the saddlebag and the stash, refills health and
     * ends the day there.
     */
    stageHome: z.boolean(),
    /** A rider this close to a town (its spot on the line) can take the stage home. */
    stageTownTiles: positive,
  }).strict(),
  cashOut: z.object({
    /** F on the horse during a run cashes out. */
    enabled: z.boolean(),
    /** Cashing out shuts that train's doors. */
    closeDoors: z.boolean(),
    /** Being thrown off by a guard shuts that train's doors. */
    closeDoorsOnThrownOff: z.boolean(),
    /** A guard throw that shuts the doors ends the run `caught` (Devlin, PR #46 playtest). Off for later, when outside ladders give a way back on. */
    shutDoorsEndRun: z.boolean(),
    /** Shut doors open again after this long (0: never, for the rest of the session). */
    doorsReopenSec: z.number().min(0),
  }).strict(),
  horse: z.object({
    /** Tiles per second. */
    maxSpeed: positive,
    /** Tiles per second squared, as are the rates below. */
    accel: positive,
    /** Slowdown while holding S. */
    brake: positive,
    /** Slowdown with the throttle released, under the coast throttle model. */
    dragTilesPerSec2: positive,
    /** How fast W and S move the target speed under the cruise throttle model. */
    cruiseTargetRateTilesPerSec2: positive,
    /** Top speed on slow ground, as a fraction of maxSpeed. */
    slowZoneSpeedScale: z.number().gt(0).max(1),
    /** Top speed wading through water, as a fraction of maxSpeed; entering water drops to it at once. */
    waterSpeedScale: z.number().gt(0).max(1),
    /** How fast the horse turns toward the steered heading. */
    turnRateDegPerSec: positive,
    /** steering variant group: direction keys set a screen heading, or A/D turn the horse. */
    steering: z.enum(['screen', 'heading']),
    /** throttleModel variant group: what releasing W does. */
    throttleModel: z.enum(['hold', 'coast', 'cruise']),
    /** After boarding, the riderless horse runs off for this long and then leaves the world (U4). */
    runOffSec: z.number().min(0),
    /** handlingModel variant group (`arcade-boost` on, `arcade` off): Shift gives a short burst above top speed, then a cooldown (G20). */
    boost: z.object({
      /** Shift boosts the horse. */
      enabled: z.boolean(),
      /** How long the burst lasts. */
      durationSec: positive,
      /** Top speed during the burst, as a multiple of maxSpeed (1.4 is +40%). */
      topSpeedScale: z.number().min(1),
      /** Wait after a burst ends before the next. */
      cooldownSec: z.number().min(0),
      /** Extra acceleration toward the raised top speed during the burst, on top of the throttle. */
      accelTilesPerSec2: positive,
    }).strict(),
    /**
     * The ridden horse shies from rocks, trees and walls ahead (Devlin, 2026-12-14): it reins in hard
     * and veers toward the clearer side, so running into them is rare and soft. Trains are not avoided.
     */
    shy: z.object({
      /** The horse shies at all. */
      enabled: z.boolean(),
      /** It also turns toward the clearer side, not just slows. */
      steer: z.boolean(),
      /** While steering away it turns this many ticks' worth of its normal turn rate each tick (on top of the rider's own steering). */
      turnTicks: z.number().int().min(0),
      /** It looks this far ahead, in seconds of travel at its speed. */
      lookaheadSec: z.number().min(0),
      /** ...and at least this many tiles. */
      minLookTiles: z.number().min(0),
      /** It reins in to this speed; slower than this it does not shy, so you can walk right up to a rock. */
      safeSpeedTilesPerSec: z.number().min(0),
      /** How hard it reins in. */
      brakeTilesPerSec2: positive,
    }).strict(),
  }).strict(),
  /**
   * Outside the cars (sneaking PR 2): end platforms, the coupling between them and side ledges.
   * Sizes may be fractions of a tile: the grid gives each a whole number of cells and cuts the
   * outermost short, so the train's spacing in the world is exact.
   */
  outside: z.object({
    /** Side ledges are walkable (off: they are still drawn, but blocked). */
    ledges: z.boolean(),
    /** Depth of the platform at each end of every car; with the coupling gap this spaces the cars apart. */
    platformDepthTiles: z.number().min(0).max(8),
    /** Open gap between two cars' platforms, crossed on the coupling plate. */
    couplingGapTiles: z.number().min(0).max(8),
    /** Width of the coupling plate across the gap, centred on the car (end doors are rows 2-4 of 7). */
    gangwayWidthTiles: z.number().int().min(0),
    /** Width of the ledge outside each long wall (any width over 0: on a ledge you press flat against the wall). */
    ledgeWidthTiles: z.number().min(0).max(4),
    /** Open doorways (end and side doors) do not block sight, so a guard sees out onto a platform or the ledge by a door, and through the end doors along the train. */
    seeThroughDoorways: z.boolean(),
    /** Top speed on a platform or the coupling plate (inside: 4 walking, 8 running). */
    platformSpeedTilesPerSec: positive,
    /** Top speed shimmying along a ledge. */
    ledgeSpeedTilesPerSec: positive,
    /** How far footsteps carry on a platform and on a ledge, as a multiple (floor is 1). */
    platformNoise: z.number().min(0),
    /** Moving on a ledge, at any pace: how far it carries, through the wall (Devlin, 2026-10-21: a guard just the other side hears you). */
    ledgeNoiseRadiusTiles: z.number().min(0),
    /** Trackside rocks: blocked ground this far outward of a player on a ledge scrapes them (collision scrape damage); under them, knocks them off when `knockOff` is on, shutting the train's doors only with `closeDoors`. */
    scrape: z.object({
      /** How far outward of a player on a ledge the rocks reach to scrape them. */
      glanceTiles: z.number().min(0),
      /** A rock right under a player on a ledge knocks them off the train. */
      knockOff: z.boolean(),
      /** Being knocked off by a rock shuts the train's doors. */
      closeDoors: z.boolean(),
    }).strict(),
    /** Walking on the roofs (sneaking PR 3). */
    roof: z.object({
      /** Ladders and roofs are there to use (off: no ladders, so no one gets up). */
      enabled: z.boolean(),
      /** Which end platforms of a car with ladders have one. */
      ladderEnds: z.enum(['both', 'front', 'rear']),
      /** The share of a train's cars that have ladders (at least one car); which ones is fixed by the train's car list (Devlin, PR #36: 2 of 3). */
      ladderCarShare: z.number().gt(0).max(1),
      /** The row across the car the ladder stands at (0 is the left side; end doors are rows 2-4 of 7). */
      ladderRow: z.number().int().min(0),
      /** E climbs within this distance of a ladder's foot (on the platform) or its top (on the roof). */
      ladderReachTiles: positive,
      /** How long a climb up or down takes, for the player and for guards. */
      climbSec: z.number().min(0),
      /**
       * `perTrain` ladders up the long sides of the cars that have end ladders. The train id and car
       * list pick the car, side, end and (when ranged) distance from that end. Reached by jumping
       * from the horse (`boarding.targets.sideLadders`) or with E from the ledge beside it; it climbs
       * to the roof in `climbSec` (issue #60, PR #65).
       */
      sideLadder: z.object({
        /** The car end the side ladder is measured from (`either` picks one for each train). */
        end: z.enum(['front', 'rear', 'either']),
        /** How far in from that end it stands, or [min, max] tiles for a deterministic per-train pick. */
        fromEndTiles: z.union([
          z.number().min(0.5),
          z.tuple([z.number().min(0.5), z.number().min(0.5)]).refine(([min, max]) => min <= max, { message: 'minimum must not be above maximum' }),
        ]),
        /** How many side ladders a train has. */
        perTrain: z.number().int().min(0),
      }).strict(),
      /** Climbing, more than this share of the way up a ladder you are out of reach of a guard at its foot (Devlin, PR #65). */
      climbSafeShare: z.number().min(0).max(1),
      /** Top speed on a roof, running; walking is half, crouched is this times player.crouch.speedScale (inside: 8 running). */
      speedTilesPerSec: positive,
      /** Footsteps on a roof carry this far to a guard in the car below or on a roof: walking, running, crouched; and the thud of a jump's landing for landSec. */
      noise: z.object({
        /** How far walking on a roof carries. */
        walkRadiusTiles: z.number().min(0),
        /** How far running on a roof carries. */
        runRadiusTiles: z.number().min(0),
        /** How far crouching on a roof carries. */
        crouchRadiusTiles: z.number().min(0),
        /** How far the thud of a jump's landing carries. */
        landRadiusTiles: z.number().min(0),
        /** How long the landing thud lasts. */
        landSec: z.number().min(0),
      }).strict(),
      /** A guard out on a platform, the coupling or a ledge sees you on a roof within this far of the edge over them (inside, never). */
      edgeSeenTiles: z.number().min(0),
      /** The same, crouched. */
      crouchEdgeSeenTiles: z.number().min(0),
      /** How far a guard up on a roof sees along the roofs (Devlin, PR #36: the whole car). */
      guardSightTiles: positive,
      /** Guards who heard or saw you up there climb up after you (off: they stand below and look up). */
      guardsClimb: z.boolean(),
      /**
       * Guards on a roof run and jump the gap to follow you to the next car's roof, landing short on the
       * platform this share of the time; they also climb a neighbour's ladder to reach a roof without one,
       * and drop off a roof end when their car has no ladder down (Devlin, PR #36 playtest, 2026-10-28).
       */
      guardJump: z.object({
        /** Guards jump the gaps between roofs. */
        enabled: z.boolean(),
        /** The share of guard jumps that land short on the platform. */
        shortShare: z.number().min(0).max(1),
      }).strict(),
      /** A drop off a roof onto the platform or coupling (a short jump, or walking off the end) staggers you this long; it is loud, like the landing stumble. */
      dropStumbleSec: z.number().min(0),
      /** Space on a roof: you fly airSec at your speed, plus pushTiles; a running jump clears a gap only from near the edge. */
      jump: z.object({
        /** How long a jump keeps you in the air, moving at your speed. */
        airSec: positive,
        /** Extra distance every jump adds on top of your speed x airSec. */
        pushTiles: z.number().min(0),
        /** How high the player is drawn at the top of a jump (view only). */
        liftTiles: z.number().min(0),
      }).strict(),
      /** Falling off a roof (a bad jump or a slip) brings the guards in the car you fell from and `cars` cars either side to check, for at least checkSec. */
      fallAlert: z.object({
        /** Falling off a roof sends guards to check. */
        enabled: z.boolean(),
        /** Guards this many cars either side of the fall come too. */
        cars: z.number().int().min(0),
        /** Guards search where you fell for at least this long. */
        checkSec: z.number().min(0),
        /** Dropping off a roof onto a platform, the coupling or a ledge (a short jump, or walking off a roof end) alerts every guard in the car you land on (Devlin, PR #61). Off with `enabled` too. */
        landedCar: z.boolean(),
      }).strict(),
      /**
       * Slipping on curves: the curve's pull (train speed² x curvature) times your share of top roof
       * speed at thresholdTilesPerSec2 or more starts a slip; you slide outward at slideTilesPerSec
       * until you push the other way for leanSec; then no slip for cooldownSec.
       */
      slip: z.object({
        /** Fast curves can make you slip on a roof. */
        enabled: z.boolean(),
        /** The curve pull, times your share of top roof speed, that starts a slip. */
        thresholdTilesPerSec2: z.number().min(0),
        /** How fast a slip slides you toward the outside edge. */
        slideTilesPerSec: z.number().min(0),
        /** Push against the slide this long to recover. */
        leanSec: z.number().min(0),
        /** No new slip for this long after one ends. */
        cooldownSec: z.number().min(0),
        /** Guards on a roof slip too (Devlin, PR #36 playtest): the same pull test at their pace, sliding outward for guardCatchSec before they catch themselves; they never fall. */
        guards: z.boolean(),
        /** How long a slipping guard slides before catching themselves. */
        guardCatchSec: z.number().min(0),
      }).strict(),
      /**
       * A roof hatch in the middle of a car (core loop PR): E on the roof over it drops you in,
       * staggering for dropStumbleSec like any drop, and E under it inside climbs out. Guards use ladders only.
       */
      hatch: z.object({
        /** Which cars have one: `prize`, the cars a prize was placed in at commit; `all`; or `none`. */
        cars: z.enum(['prize', 'all', 'none']),
        /** The chance each of those cars really gets one, rolled per run (Devlin, PR #68: half the prize cars). */
        share: z.number().min(0).max(1),
        /** How long going through a hatch takes, either way. */
        climbSec: z.number().min(0),
        /** E works within this distance of the hatch. */
        reachTiles: positive,
      }).strict(),
    }).strict(),
  }).strict(),
  /** Light guards (phase 2 M3): patrol, sight cone and noise, unaware to suspicious to alert; no combat yet. */
  ai: z.object({
    /** guards variant group: false puts no guards on any train, for testing the train without them (on when absent). */
    guardsEnabled: z.boolean().optional(),
    /** guardCatch variant group: `heat-only` guards only raise heat; `thrown-off` alert guards chase and throw the player off the train. */
    guardCatch: z.enum(['heat-only', 'thrown-off']),
    /** Walking a patrol route, and going back to it or to the post. */
    patrolSpeedTilesPerSec: positive,
    /** Pause at each end of a route that is not a loop. */
    patrolPauseSec: z.number().min(0),
    /** An alert guard's chase under guardCatch `thrown-off` (the player walks at half player.speedTilesPerSec and runs at full). */
    chaseSpeedTilesPerSec: positive,
    /** How fast a guard turns to face where it walks or what it noticed. */
    turnRateDegPerSec: positive,
    /** The sight cone; cells with blocksSight stop it. */
    sight: z.object({
      /** How far a guard sees. */
      rangeTiles: positive,
      /** How far a guard out on a ledge sees. */
      ledgeRangeTiles: positive,
      /** Half the cone's angle (90 sees everything in front, 180 all around). */
      coneHalfAngleDeg: z.number().gt(0).max(180),
      /** A cell with at least this `cover` between a guard and a crouched player blocks the guard's sight of them (crates 0.5, barrels 0.4). */
      crouchCoverMin: z.number().min(0),
    }).strict(),
    /** Footsteps carry this far walking, running and crouching, times the noise of the cell the player is on. */
    noise: z.object({
      /** How far walking carries. */
      walkRadiusTiles: z.number().min(0),
      /** How far running carries. */
      runRadiusTiles: z.number().min(0),
      /** How far crouching carries. */
      crouchRadiusTiles: z.number().min(0),
      /** How far searching loot carries (holding E on a slot), crouched or not. */
      searchRadiusTiles: z.number().min(0),
      /** How far the stumble after a good landing carries, moving or not (Devlin, 2026-10-20: loud, like running). */
      stumbleRadiusTiles: z.number().min(0),
      /** How far whistling for your horse (F aboard) carries, for whistleSec (Devlin, PR #68 playtest: about a loot search; 0 is silent). */
      whistleRadiusTiles: z.number().min(0),
      /** How long the whistle's noise lasts. */
      whistleSec: z.number().min(0),
    }).strict(),
    /** A suspicious guard that keeps seeing the player this long goes alert and raises the alarm. */
    alertAfterSec: z.number().min(0),
    /** A suspicious guard with no sight or sound of the player this long goes back to unaware. */
    calmSec: z.number().min(0),
    /** An alert guard that has not seen or heard the player this long drops back to suspicious. */
    alertCalmSec: z.number().min(0),
    /** A chasing guard that has not seen or heard the player this long gives up the chase: it stays alert and searches where it last knew they were. */
    loseSightSec: z.number().min(0),
    /** An alert, chasing guard this close catches the player (guardCatch `thrown-off`). */
    catchRangeTiles: positive,
    /** Share of carried items lost when a guard throws the player off, rounded up, picked at random (0 keeps everything). */
    thrownOffLootShare: z.number().min(0).max(1),
    /** Share of max health a guard throw-off costs (stakes PR); falls and failed jumps use `boarding.failure.damageFraction`. */
    thrownOffDamageFraction: fraction,
    /** The share of carried loot lost when a trackside rock knocks the player off a ledge. */
    fellLootShare: z.number().min(0).max(1),
    /** The share of carried loot lost in a fall off the roof: a bad gap jump or a slip (all of it by default, Devlin's issue #85 answer). */
    roofFallLootShare: z.number().min(0).max(1),
    /** A suspicious guard whose sighting or sound was outside the car (platform, coupling, ledge) walks out to look there. */
    suspiciousStepOutside: z.boolean(),
    /** A suspicious guard walks toward where it saw or heard the player instead of standing and staring. */
    suspiciousApproach: z.boolean(),
    /**
     * Heat bands scale every guard on the train (phase 2 M6b, G34, G49, G53): one entry per band,
     * low / mid / high (`heat.bandEdgeShares`), added to or multiplying the values above. In-car
     * sight `sight.rangeTiles` + sightBonusTiles (ledge range and cone angle unchanged); `calmSec` +
     * calmBonusSec (a suspicious guard's calm-down); `alertCalmSec` + searchBonusSec (an alert guard
     * that lost you searches this much longer before it gives up, 3 / 4 / 5 s with the defaults);
     * hearing (how far your noise reaches it) x hearingScale; chase speed + chaseBonusTilesPerSec. roundsBonusShare is added to the share of patrolling guards on rounds (`ai.rounds.share`).
     */
    /**
     * Guards chasing you no faster than you can go (Devlin, PR #68 playtest: guards outside the car
     * outran a player carrying loot, worse at high heat). With several players, the fastest counts.
     */
    matchPlayerSpeed: z.object({
      /** Out on a platform, ledge, coupling or roof, a guard goes no faster than scale x the speed the player could go there now, slowed by what they carry (not by crouching or searching). */
      outside: z.boolean(),
      /** The same cap inside the cars. */
      inside: z.boolean(),
      /** The guard's cap as a share of the player's speed. */
      scale: positive,
    }).strict(),
    heatGuards: z.object({
      /** Heat bands change the guards. Off, every guard plays at the low band at any heat. */
      enabled: z.boolean(),
      /** In-car sight added per band, low / mid / high, in tiles. Ledge and roof sight don't change. */
      sightBonusTiles: band(z.number().min(0)),
      /** Seconds added per band to a suspicious guard's calm-down (`ai.calmSec`). */
      calmBonusSec: band(z.number().min(0)),
      /** Seconds added per band to the search after an alert guard loses you (`ai.alertCalmSec`). */
      searchBonusSec: band(z.number().min(0)),
      /** How far your noise reaches a guard, multiplied per band. */
      hearingScale: band(positive),
      /** Chase speed added per band, in tiles per second. */
      chaseBonusTilesPerSec: band(z.number().min(0)),
      /** Share of patrolling guards added to `ai.rounds.share` per band: unaware guards join rounds as heat rises. */
      roundsBonusShare: band(z.number().min(0)),
    }).strict(),
    /**
     * A guard that goes alert remembers you for the rest of the run, that guard only (G49, G50): its
     * in-car sight gets sightBonusTiles more and its hearing x hearingScale, on top of the band. No
     * change to chase. A new train (Tab) brings fresh guards.
     */
    guardMemory: z.object({
      /** An alerted guard remembers you for the rest of the run (red eye). */
      enabled: z.boolean(),
      /** Extra in-car sight, in tiles, for a guard that remembers you. */
      sightBonusTiles: z.number().min(0),
      /** Hearing multiplier for a guard that remembers you, on top of the band. */
      hearingScale: positive,
    }).strict(),
    /**
     * Searching where they lost you (Devlin, PR #58 playtest): an alert guard that loses you always
     * walks to the last spot it saw or heard you, and does not calm down on the way (up to
     * `reachTimeoutSec`). There it looks around for `lookAroundSec` (+ the band's `heatGuards.searchBonusSec`):
     * it checks up to `maxSpots` hiding places within `radiusTiles` of that spot, nearest first, at
     * `speedTilesPerSec`, peeking `peekSec` at each, then sweeps where it stands until the time is up.
     * Only then can it calm down. `places` picks the kinds of hiding place. Off, an alert guard that
     * loses you walks to the spot and sweeps there until `alertCalmSec` runs out, as before.
     */
    search: z.object({
      /** Guards that lose you check the last spot and look round the hiding places near it. */
      enabled: z.boolean(),
      /** A guard that remembers you (`guardMemory`) also checks and searches when it is only suspicious (heard or glimpsed you). */
      whenSuspicious: z.boolean(),
      /** A guard that hears a distraction rock land searches round where it landed the same way (Devlin, PR #68). */
      distractions: z.boolean(),
      /** How long the look-around lasts once it reaches the last spot, before heat bands add `heatGuards.searchBonusSec`. */
      lookAroundSec: z.number().min(0),
      /** How long it may take to reach the last spot before it gives up and looks around where it is. */
      reachTimeoutSec: z.number().min(0),
      /** How far (walking steps from the last spot) it goes to check hiding places. */
      radiusTiles: z.number().min(0),
      /** How many hiding places it checks at most. */
      maxSpots: z.number().int().min(0),
      /** How long it looks each way at a hiding place: a doorway has one way (out), a platform by the gap three (across to the next car, then along each side). */
      peekSec: z.number().min(0),
      /** After the look-around, until it calms down: `stand` still where it is, facing the way it last looked, or keep turning to `sweep` back and forth. */
      afterSearch: z.enum(['stand', 'sweep']),
      /** How fast it turns while sweeping back and forth, in degrees per second (its full turn rate is `ai.turnRateDegPerSec`). */
      sweepTurnRateDegPerSec: z.number().min(0),
      /** How long it turns one way before turning back while sweeping. */
      sweepSec: z.number().min(0),
      /** Its pace while searching (patrol 1.5, chase 4). */
      speedTilesPerSec: positive,
      /** Which hiding places it checks. */
      places: z.object({
        /** Doorways: it steps out of a door (end or side), looks out, then both ways along the platform or ledge. */
        doors: z.boolean(),
        /** The gap between cars: it steps onto the coupling and looks both ways along the sides. */
        gaps: z.boolean(),
        /** Low cover inside (crates, barrels, benches): it stands beside it and looks past it at both sides, where you would crouch. */
        cover: z.boolean(),
      }).strict(),
    }).strict(),
    /**
     * Rounds between cars (Devlin, 2026-10-28): this share of the guards that have a patrol route walk
     * rounds instead, through the end doors and over the platforms to a stop in each car up to
     * `reachCars` either side of their own (cars with guard spawns or routes only), pausing `pauseSec`
     * at each stop, then back. 0 keeps every guard in its own car. With chance `walkerChance` a train
     * also gets one walker: a patrolling guard whose rounds take in every car it can reach, end to end.
     * A train type's `guards.rounds` overrides any of share, reachCars and walkerChance.
     */
    rounds: z.object({
      /** Share of the guards with a patrol route that walk rounds to the next cars instead (0 keeps every guard in its own car). */
      share: z.number().min(0).max(1),
      /** How many cars either side of its own a guard's rounds go. */
      reachCars: z.number().int().min(0),
      /** Chance a train has one walker: a patrolling guard whose rounds take in every guarded car, end to end. */
      walkerChance: z.number().min(0).max(1),
      /** Pause at each stop of a guard's rounds, looking along the car toward the next stop. */
      pauseSec: z.number().min(0),
      /** The walker's pace; the patrol pace by default, since faster felt wrong (Devlin, PR #51 playtest). */
      walkerSpeedTilesPerSec: positive,
    }).strict(),
    /**
     * Guards stop to talk (Devlin, PR #51 playtest): a calm guard on rounds that comes within
     * `rangeTiles` of another calm guard stops with it for `durationSec`, both facing each other, their sight
     * reaching only `sightScale` as far. No talk again for `cooldownSec` after.
     */
    talk: z.object({
      /** Guards on rounds stop to talk to the guards they meet. */
      enabled: z.boolean(),
      /** How close two guards come before they stop to talk. */
      rangeTiles: positive,
      /** How long they talk. */
      durationSec: z.number().min(0),
      /** How long after a talk before that guard talks again. */
      cooldownSec: z.number().min(0),
      /** A talking guard's sight range, as a share of its usual range. */
      sightScale: z.number().min(0).max(1),
    }).strict(),
  }).strict(),
}).strict();
export type Game = z.infer<typeof GameSchema>;

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'lowercase id with dashes');

export const VariantSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  group: z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/, 'camelCase group name'),
  label: z.string(),
  /** One line on what this variant does, shown in the experiment editor. */
  help: z.string().optional(),
  question: z.string(),
  patch: z.record(z.unknown()),
}).strict();
export type Variant = z.infer<typeof VariantSchema>;

export const PresetSchema = z.object({
  schemaVersion: z.literal(1),
  id,
  /** A preset to build on: its variants and values apply first, and this preset's replace them. */
  extends: id.optional(),
  /** Exactly one variant per group, counting the ones inherited through `extends`. */
  variants: z.record(z.string()),
  /**
   * Variant picks for one map only, by map id, e.g. `{ "alpha-flats": { "trainMix": "all-mail" } }`.
   * They replace `variants` when the game runs that map; a group a preset further down the `extends`
   * chain picks in its own `variants` is no longer replaced, and `?v=` on the URL always wins.
   */
  mapVariants: z.record(z.record(z.string())).optional(),
  /** Config values for one map only, by map id, merged over `values` (and every preset's `values`) when the game runs that map; `?set=` still wins. */
  mapValues: z.record(z.record(z.unknown())).optional(),
  /** Plain config values this preset sets, as a partial game.json tree (numbers are values, not variants). */
  values: z.record(z.unknown()).optional(),
}).strict();
export type Preset = z.infer<typeof PresetSchema>;
