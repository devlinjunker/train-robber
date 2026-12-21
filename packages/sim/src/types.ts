import type { RngState } from './rng';

export type PlayerId = number;

export type Command =
  /**
   * Quantized axes -127..127 in screen sense: x right, y down, so W sends y = -127.
   * Throttle is -y (W accelerates, S brakes). x steers relative to the horse's heading
   * under the heading-relative steering variant and is ignored under screen-relative.
   */
  | { type: 'move'; x: number; y: number }
  /**
   * Screen-relative steering: the world-space direction the horse should turn to face,
   * quantized like `move`. The client maps screen keys to world space, so the sim never
   * sees the screen. 0, 0 keeps the current heading. Ignored under heading-relative steering.
   */
  | { type: 'steer'; x: number; y: number }
  /**
   * E: commit to the train in range when idle (as `startRun` with no id). Aboard, E is held to
   * search a loot slot: the client sends `held: true` on press and `held: false` on release.
   */
  | { type: 'interact'; held: boolean }
  /** Drop carried item `slot` (0 is the first picked up) onto the floor, to swap it for another. */
  | { type: 'drop'; slot: number }
  /** Space: the boarding jump, sampling the meter on this tick. */
  | { type: 'jump' }
  /** Commit to a train; without an id, the nearest one that can be committed to. */
  | { type: 'startRun'; trainId?: string }
  /**
   * Tab: move the commitment to another free train during `approach` (or a failed jump's stun),
   * keeping the run, its timer and health. Without an id, the nearest one `switchTarget` names.
   */
  | { type: 'switchTrain'; trainId?: string }
  /** Esc: end the run in any phase but `ended` and reset to playerSpawn. */
  | { type: 'cancelRun' }
  /** R, while `playtest.quickRetry` is on: end the run and wait on the horse behind the train. */
  | { type: 'quickRetry' }
  /**
   * Playtest only, while `playtest.debugHeatStep` is above 0, so heat can be tried before loot and
   * guards exist. H raises heat by that step (cause `debug`); with `source` (Shift+H sends
   * `alarmRaised`) it raises what that source would, with its cause, as if the event happened.
   */
  // dev-only: remove debugHeat from the release command set.
  | { type: 'debugHeat'; source?: HeatSource }
  /**
   * F, aboard: whistle for the horse (U4). The first whistle starts `extracting` and places the horse
   * behind the train on the player's side; another while it is coming or alongside sends it to the
   * side the player is now nearest.
   */
  | { type: 'whistle' }
  /** Shift, mounted: a burst above top speed for `horse.boost.durationSec`, then a cooldown (handlingModel `arcade-boost`). */
  | { type: 'boost' }
  /**
   * F, on the horse during a run (after a guard threw you off): end the run `cashedOut`, banking
   * what you carry, and close that train's doors (`cashOut` config) so it cannot be committed to.
   */
  | { type: 'cashOut' }
  /**
   * C, aboard: crouch (`on: true`) or stand. Crouching walks at `player.crouch.speedScale`, makes
   * `ai.noise.crouchRadiusTiles` of noise, and hides you behind cover of at least
   * `ai.sight.crouchCoverMin`. The client sends it as a toggle or while C is held (?crouch=).
   */
  | { type: 'crouch'; on: boolean }
  /**
   * E at a ladder (sneaking PR 3): on an end platform within `outside.roof.ladderReachTiles` of a
   * ladder, climb onto that car's roof; on a roof by a ladder at its end, climb down to the platform.
   * Climbing takes `outside.roof.climbSec`. Space on the roof is the gap jump (`jump`).
   */
  | { type: 'climb' }
  /**
   * C held on the horse with no run on (stakes PR): make camp where you are once held for
   * `bank.campHoldSec`, if far enough off the line and out of the robbed train's sight. Sent with
   * `held: true` on press and `held: false` on release.
   */
  | { type: 'camp'; held: boolean }
  /** At camp, buy the `life.tickets` entry `ticket` out of the territory: the outlaw rides off alive. */
  | { type: 'buyTicket'; ticket: string }
  /**
   * A click aboard (core loop PR, Devlin's PR #68 playtest: point and click, ahead of combat): throw
   * a distraction rock at (x, y) in the frame of the player's car, landing there or
   * `verbs.throw.rangeTiles` along the way, short of any wall. Without a point it goes the way you
   * are moving. Guards near where it lands go to look. `verbs.throw.perRun` per run.
   */
  | { type: 'throw'; x?: number; y?: number }
  /**
   * Combat test (`combat.enabled`): a click (or T) aboard fires the revolver at (x, y) in the frame
   * of the player's car. Shots fly `combat.shot.rangeTiles` in train coordinates; walls stop them.
   */
  | { type: 'fire'; x: number; y: number }
  /** Combat test: Y aboard reloads the revolver early (`combat.player.reloadSec`). */
  | { type: 'reload' }
  /** Combat test: the item wheel (T aboard) puts `item` in hand; the revolver then takes `combat.player.drawSec` to draw. */
  | { type: 'equip'; item: HandItem }
  /**
   * K, off a run, while `playtest.endDayKey` is on (phase 2 M6b, G56): end the day as death does,
   * without the death: full health, day + 1, and the `wanted.decay` rule runs.
   */
  // dev-only: remove endDay from the release command set.
  | { type: 'endDay' };

export interface InputFrame { player: PlayerId; commands: Command[] }

/** `idle` means no run; the others are `RunState.phase`. */
export type RunPhase = 'idle' | 'approach' | 'boarding' | 'aboard' | 'extracting' | 'ended';
/** `caught`: a guard threw you off with nothing left to carry and the train shut its doors (Devlin, PR #46 playtest). */
export type RunOutcome = 'died' | 'cancelled' | 'expired' | 'extracted' | 'cashedOut' | 'caught';
/** What changed the persistent state: a run's outcome, or banking the saddlebag by making camp (stakes PR). */
export type PersistentCause = RunOutcome | 'banked' | 'ticket';
/** What raised heat: an event-based source from `heat.sources`, or the playtest debug key. (Time-aboard heat was removed in M6b.) */
/** `witnessed`: committed inside a town's limits (town law): heat starts at `townLaw.witness.heatShare`. */
export type HeatCause = 'shotFired' | 'alarmRaised' | 'playerSpotted' | 'actorKilled' | 'lootTaken' | 'debug' | 'witnessed';
/** Event-based heat sources in `heat.sources`. */
export type HeatSource = Exclude<HeatCause, 'debug' | 'witnessed'>;
/** The heat band a run is in: 0 low, 1 mid, 2 high (`heat.bandEdgeShares`). */
export type HeatBandIndex = 0 | 1 | 2;
/** `wanted.decay`: how wanted comes down at each new day. */
export type WantedDecay = 'none' | 'per-day' | 'per-quiet-day';
export type BoardingResult = 'perfect' | 'good' | 'fail';
/** A side of the train, relative to its direction of travel. */
export type TrainSide = 'left' | 'right';
/**
 * The riderless horse during a run (U4): `away` is out of the world, `approaching` rides up after a
 * whistle, `alongside` paces beside the player's car for the pace window, and `leaving` runs off after
 * boarding or drops back after the window, then goes `away`.
 */
export type HorseCallState = 'away' | 'approaching' | 'alongside' | 'leaving';
/** What a good mount spills (mountSpill variant group, G15). */
export type MountSpill = 'random' | 'heaviest' | 'share';
/** What a horse ran into: a train car, or blocked ground (water and the map edge never hurt). */
export type CollisionTarget = 'train' | 'obstacle';
/** Why a `jump` was refused. Out of range is the boarding rule; a speed mismatch only speeds up the meter. */
export type JumpRejection = 'too far' | 'no run' | 'stunned' | 'aboard' | 'doors closed';
/** Why a mount jump (Space while extracting) was refused. */
export type MountRejection = 'no horse' | 'not at a door' | 'horse too far';
/** Why a whistle was refused. */
export type WhistleRejection = 'not aboard' | 'cooling down' | 'horse coming';
export type CommitRejection = 'run active' | 'nightfall' | 'no such train' | 'train taken' | 'doors closed' | 'out of range' | 'no train in range' | 'nearing town';
/** Why a `switchTrain` was refused; `aboard` also covers a run that has ended. */
export type SwitchRejection = 'no run' | 'aboard' | 'already committed' | 'no such train' | 'train taken' | 'doors closed' | 'out of range' | 'no train in range' | 'nearing town';
/** Why a climb was refused. */
export type ClimbRejection = 'no ladder' | 'busy';
/** `on the roof`: a drop up on a roof, mid-jump or on a ladder. */
/** Why a `fire` or `reload` was refused (combat test). */
export type GunRejection = 'reloading' | 'cocking' | 'full' | 'not in hand' | 'drawing' | 'out of ammo';
/** What the player holds with combat on (combat test item wheel); more guns and tools later. */
export type HandItem = 'rock' | 'hands' | 'revolver';
export type RejectReason = 'no rocks left' | 'busy' | GunRejection | JumpRejection | MountRejection | WhistleRejection | CommitRejection | SwitchRejection | ClimbRejection | 'standing still' | 'on the roof' | 'disabled' | 'nothing to interact with' | 'nothing to drop' | 'not aboard' | 'not mounted' | 'cooling down' | 'nothing to cash out' | CampRejection | TicketRejection;
/** Why a rider cannot make camp (stakes PR); `run active` and `not mounted` are shared with other commands. */
export type CampRejection = 'moving' | 'already camped' | 'bad ground' | 'too close to the line' | 'train sees you';
/** Why a `buyTicket` was refused. */
export type TicketRejection = 'practice' | 'no such ticket' | 'run active' | 'not at camp' | 'not at a town' | 'cannot afford';
/** Why a finished search did not take its item: either carry cap would break. */
export type LootRefusal = 'too heavy' | 'too many items';

export type SimEvent =
  /** `countdownSec` is the run's whole countdown (null with `countdown.enabled` off). */
  /** `resumed`: the commit picked up a run cancelled in place on this train (clock, heat, health and meter carried over). */
  /** `wantedLevel` is the level the run uses; `practice` marks a run at `wanted.forceLevel`, which saves nothing (G9). */
  | { type: 'RunStarted'; tick: number; player: PlayerId; runNumber: number; trainId: string; countdownSec: number | null; wantedLevel: number; day: number; resumed?: true; practice?: true; lastTrain?: true }
  | { type: 'RunPhaseChanged'; tick: number; player: PlayerId; from: RunPhase; to: RunPhase }
  /** The run's committed train changed; the run itself, its start tick and health carry on. */
  | { type: 'TrainSwitched'; tick: number; player: PlayerId; from: string; to: string }
  | { type: 'CommandRejected'; tick: number; player: PlayerId; command: Command['type']; reason: RejectReason }
  /** `meter` is the sampled position, 0 to 1. */
  /** `target` is where the jump went (absent in logs from before issue #60: a door). */
  | { type: 'BoardingAttempt'; tick: number; player: PlayerId; result: BoardingResult; attempt: number; meter: number; target?: BoardingTargetKind }
  | { type: 'DamageDealt'; tick: number; target: PlayerId; amount: number; health: number; cause: 'boarding' | 'mount' }
  /** An alert guard caught the player (guardCatch `thrown-off`): the failed-boarding damage. */
  | { type: 'DamageDealt'; tick: number; target: PlayerId; amount: number; health: number; cause: 'thrownOff' }
  /** A trackside rock knocked the player off a ledge: the same failed-boarding damage as being thrown off. */
  | { type: 'DamageDealt'; tick: number; target: PlayerId; amount: number; health: number; cause: 'fell' }
  /** A guard's shot hit the player (combat test). */
  | { type: 'DamageDealt'; tick: number; target: PlayerId; amount: number; health: number; cause: 'shot'; guard: number }
  /** Running into or scraping a train, or running into blocked ground; `impact` is the speed the horse lost, tiles/s. */
  | { type: 'DamageDealt'; tick: number; target: PlayerId; amount: number; health: number; cause: 'collision'; against: CollisionTarget; kind: 'crash' | 'scrape'; impact: number }
  /** Every heat gain, after clamping to `heat.maxHeat`: `heat` is the new value, `delta` what was actually added. */
  | { type: 'HeatChanged'; tick: number; heat: number; delta: number; cause: HeatCause }
  /**
   * The day ends: health ran out (`died`; `onRun` when a run was on, which also ends `died`), the
   * rider made camp off a run (`camp`, stakes PR), took the stage home from a town (`home`), the
   * day's `life.trainsPerDay` runs ended (`dusk`), or the debug End day key (`endDay`, off a run only).
   */
  | { type: 'DayEnded'; tick: number; player: PlayerId; day: number; cause: 'died' | 'camp' | 'home' | 'dusk' | 'endDay' | 'nightfall'; onRun: boolean }
  /**
   * At a new day the `wanted.decay` rule took wanted from `from` to `to` (phase 2 M6b). `practice`:
   * the in-session level of a `wanted.practiceMoves` session, so nothing is saved.
   */
  | { type: 'WantedDecayed'; tick: number; player: PlayerId; day: number; rule: WantedDecay; from: number; to: number; practice?: true }
  /** G8 day clock: dusk began for this player (`day.duskSec` before nightfall); `lastTrain` names the train marked as the day's last, or null when none was free. */
  | { type: 'DuskStarted'; tick: number; player: PlayerId; day: number; lastTrain: string | null }
  /** G8 day clock: the light is gone. No new commits; a run on holds the clock until it ends, then `graceSec` to make camp. */
  | { type: 'Nightfall'; tick: number; player: PlayerId; day: number; onRun: boolean; graceSec: number }
  /**
   * The outlaw's life ended (`life`): `died` under `permadeath`, `rodeOff` when the last day of a
   * `life.days` life ended alive (making camp or dusk), or the outlaw bought `ticket` out of the
   * territory at a town (at camp on a map with no towns; its price already off the bank in `persistent`). `days` is the days the life saw and
   * `persistent` the save as it ended; a new outlaw then starts at the spawn on day 1, full health,
   * bank 0, wanted 0 and an empty saddlebag and stash (lifetime earned carries on).
   */
  | { type: 'LifeEnded'; tick: number; player: PlayerId; cause: 'died' | 'rodeOff'; days: number; persistent: PersistentState; ticket?: string }
  /** A new day (after a death, back at the spawn at full health; after making camp, the stage home or dusk, where the rider is: camp only heals with `bank.campHeals`). */
  | { type: 'DayStarted'; tick: number; player: PlayerId; day: number; health: number }
  /**
   * `retry` marks a quick retry, which ends the run as a cancel. `countdownLeftSec` is the time
   * left on the clock (kept for cancels too, so cancelling to dodge expiry is measurable, U6;
   * null with the countdown off) and `heat` the heat at the end. `cashOut` is the loot value banked
   * (a cash-out on F), else 0. `endOfLine`: on an open line under the fixed countdown, the committed
   * train reached the end of the line (the run expires there). `town`: under trainClock `next-town`,
   * the town the train pulled into when the run expired. `practice`: a `wanted.forceLevel` run, so
   * `cashOut` is what the outcome would have banked, but nothing was saved (G9). `heatRoll` (phase 2 M6b): the chance of
   * +`wanted.perHeatRoll` wanted (heat as a share of max), the roll drawn (0 to 1, a hit when below
   * the chance) and whether it hit; null when the outcome's `heatRoll` is off. `lootLeftValue` and
   * `lootLeftItems` are the loot still in the committed train when the run ended (hidden or not), for
   * the Playtests page.
   */
  /**
   * `stashed` (stakes PR, `bank.atCamp`): the value that went into the saddlebag instead of the bank,
   * to bank when you make camp; `cashOut` is then 0. `lootMultiplier` is the wanted bonus both include
   * (1 + `wanted.lootBonusPerLevel` x the run's wanted level).
   */
  | { type: 'RunEnded'; tick: number; player: PlayerId; outcome: RunOutcome; durationTicks: number; boardingAttempts: number; retry: boolean; countdownLeftSec: number | null; heat: number; cashOut: number; stashed: number; lootMultiplier: number; heatRoll?: HeatRoll | null; lootLeftValue: number; lootLeftItems: number; endOfLine?: true; practice?: true; town?: string; lastTrain?: true }
  /**
   * Banked the saddlebag and the stash: `value` from `items` items over `runs` robberies. `place` is
   * `camp` (making camp, without `bank.campStash` or on a map with no towns) or the town the rider took
   * the stage home from. PersistentChanged (`banked`) follows.
   */
  | { type: 'LootBanked'; tick: number; player: PlayerId; value: number; items: number; runs: number; place: string; practice?: true }
  /** Saddlebag loot lost on the ride: a crash spilled a share of it, or dying lost all of it. */
  | { type: 'SaddlebagLost'; tick: number; player: PlayerId; value: number; items: number; cause: 'crash' | 'died' | 'nightfall' }
  /**
   * Making camp (`bank.campStash`) moved `value` from the saddlebag into the stash and paid `fee`
   * for supplies out of it (`paid` is what the stash covered); `stash` is the stash after.
   */
  | { type: 'LootStashed'; tick: number; player: PlayerId; value: number; items: number; fee: number; paid: number; stash: number }
  /** Dying lost the stash too. */
  | { type: 'StashLost'; tick: number; player: PlayerId; value: number; items: number }

  /**
   * A whistle placed the horse behind the train: `delaySec` was drawn from the horse stream, and the
   * horse starts delay x closing speed back from the player's place in the train (at least a few
   * tiles behind the last car); `distanceTiles` is how far behind the last car. `whistle` counts the run's whistles.
   */
  | { type: 'HorseWhistled'; tick: number; player: PlayerId; side: TrainSide; delaySec: number; distanceTiles: number; whistle: number }
  /** The horse reached the lane beside the player's car; the pace window starts. */
  | { type: 'HorseArrived'; tick: number; player: PlayerId; side: TrainSide; paceWindowSec: number }
  /** The pace window ran out and the horse drops back; a whistle works again after `cooldownSec`. */
  | { type: 'HorseDeparted'; tick: number; player: PlayerId; cooldownSec: number }
  /** A whistle while it was coming or alongside sent the horse to the other side. */
  | { type: 'HorseSideChanged'; tick: number; player: PlayerId; from: TrainSide; to: TrainSide }
  /** The horse cannot reach the player's car (no way round the terrain, or stuck); it keeps trying. */
  | { type: 'HorseBlocked'; tick: number; player: PlayerId; reason: 'no path' | 'stuck' }
  /** The alongside horse fell `extraction.paceResetTiles` behind (rocks, a bend): it is coming again, with a fresh pace window when back. */
  | { type: 'HorseFellBehind'; tick: number; player: PlayerId }
  /** Space beside the alongside horse; `meter` is the sampled position, 0 to 1. */
  | { type: 'MountAttempt'; tick: number; player: PlayerId; result: BoardingResult; attempt: number; meter: number }
  /** A good mount spilled loot (mountSpill): the items lost, and the value lost with them. */
  | { type: 'LootSpilled'; tick: number; player: PlayerId; items: string[]; value: number; rule: MountSpill }
  /**
   * Emitted at every run end, changed or not (phase 2 M5): the host saves `after`. `outcome` is how
   * the run ended. `practice`: a `wanted.forceLevel` run, so `after` equals `before` and nothing is saved.
   */
  | { type: 'PersistentChanged'; tick: number; outcome: PersistentCause; before: PersistentState; after: PersistentState; practice?: true }
  /** A search finished and the item was taken. `car` is the car index in the train, `loot` the loot id. */
  | { type: 'LootPickedUp'; tick: number; player: PlayerId; item: string; value: number; weight: number; car: number; loot: number }
  /** A search finished but taking the item would break a carry cap, so it stays. */
  | { type: 'LootRefused'; tick: number; player: PlayerId; item: string; reason: LootRefusal; loot: number }
  | { type: 'LootRevealed'; tick: number; player: PlayerId; item: string; car: number; loot: number }
  /** Carried items lost off the train (thrown off by a guard, or a fall): gone, not left in the car. */
  | { type: 'LootLost'; tick: number; player: PlayerId; item: string; value: number; weight: number; cause: 'thrownOff' | 'fell' }
  | { type: 'LootDropped'; tick: number; player: PlayerId; item: string; value: number; weight: number; car: number; loot: number }
  /** Releasing E or moving off the slot loses the search's progress (`progress` 0 to 1). */
  | { type: 'SearchCancelled'; tick: number; player: PlayerId; loot: number; reason: 'released' | 'moved away'; progress: number }
  /** A guard's awareness changed: `sight` or `noise` raised it, `calm` let it drop after a while with no sign of the player. */
  | { type: 'GuardStateChanged'; tick: number; guard: number; from: GuardAwareness; to: GuardAwareness; cause: 'sight' | 'noise' | 'calm' }
  /** An alert guard went `ai.loseSightSec` without seeing or hearing the player: it stops chasing and searches where they were last seen. */
  | { type: 'GuardLostTrack'; tick: number; guard: number }
  /** A guard saw the player (once per guard until it calms back to unaware); raises `playerSpotted` heat. */
  | { type: 'PlayerSpotted'; tick: number; player: PlayerId; guard: number; car: number }
  /** An alert guard caught the player and threw them off the train (guardCatch `thrown-off`). */
  | { type: 'ThrownOff'; tick: number; player: PlayerId; guard: number; car: number }
  /** A trackside rock knocked the player off a ledge of car `car`: they land on the horse as if thrown off. */
  | { type: 'FellOff'; tick: number; player: PlayerId; car: number; cause: FallCause }
  /** The player finished climbing a ladder of car `car`'s `end`, onto its roof or down to its platform (sneaking PR 3). */
  /** Up or down a ladder at a car end, or through a roof hatch (`end: 'hatch'`, core loop PR). */
  | { type: 'Climbed'; tick: number; player: PlayerId; car: number; end: CarEnd | 'hatch'; to: 'roof' | 'deck'; side?: 'left' | 'right' }
  /** G: a rock thrown to distract the guards (core loop PR); `heard` guards turned to check where it landed (car frame). */
  | { type: 'DistractionThrown'; tick: number; player: PlayerId; car: number; x: number; y: number; heard: number; left: number }
  /** Space on a roof: a jump of `distanceTiles` (speed x air time plus the push) from car `car`'s roof. */
  | { type: 'RoofJumped'; tick: number; player: PlayerId; car: number; distanceTiles: number }
  /**
   * A jump or a walk off a roof's end came down on car `car`: on a roof, or short onto a platform or
   * the coupling below (a loud, staggering drop). Off the train is `FellOff` instead.
   */
  | { type: 'RoofLanded'; tick: number; player: PlayerId; car: number; on: 'roof' | 'platform' | 'coupling' | 'ledge'; jumped: boolean }
  /** A curve threw the player off balance on the roof, sliding toward side `dir` (+1 right, -1 left in the car frame); `push` is the lateral pull that did it, tiles/s². */
  | { type: 'RoofSlipped'; tick: number; player: PlayerId; car: number; dir: 1 | -1; push: number }
  /** The player leaned into the curve long enough to get their balance back. */
  | { type: 'RoofRecovered'; tick: number; player: PlayerId; car: number }
  /** A guard started up (`roof`) or down (`deck`) a ladder of car `car`. */
  | { type: 'GuardClimbing'; tick: number; guard: number; car: number; to: 'roof' | 'deck' }
  /** A guard on a roof slipped on a curve (`outside.roof.slip.guards`); it slides outward and catches itself. */
  | { type: 'GuardSlipped'; tick: number; guard: number; car: number; dir: 1 | -1 }
  | { type: 'GuardsTalking'; tick: number; guards: [number, number]; car: number }
  /** Town law: the engine reached town `town`'s platform; its lawmen step on as the cars roll past. The clock now runs to `next`. */
  | { type: 'LawArrived'; tick: number; town: string; lawmen: number; next: string }
  /** Town law: out on the train inside town `town`'s limits for `townLaw.outsideSeenSec`, the lawmen aboard saw you (`alerted`: how many went alert). */
  | { type: 'LawSawYou'; tick: number; player: PlayerId; town: string; alerted: number }
  /** A lawman stepped onto car `car`; `late` when the run began after he did. */
  | { type: 'LawmanBoarded'; tick: number; guard: number; car: number; town: string; late?: true }
  /** A lawman stepped off at town `town`'s far sign. */
  | { type: 'LawmanSteppedOff'; tick: number; guard: number; town: string }
  /** Every lawman of town `town` is off the train: the run is through it. */
  | { type: 'LawLeft'; tick: number; town: string }
  /** Esc on the commit prompt: that train commits only on E until the rider leaves its range. */
  | { type: 'CommitDeclined'; tick: number; player: PlayerId; trainId: string }
  /** A guard on a roof jumped the gap toward car `toCar` (`outside.roof.guardJump`); `short` lands it on the platform instead. */
  | { type: 'GuardJumped'; tick: number; guard: number; car: number; toCar: number; short: boolean }
  | { type: 'HorseBoosted'; tick: number; player: PlayerId }
  /**
   * Combat test: a shot left the gun of the player (`player`) or guard `guard`, from (x, y) in car `car`'s
   * frame on the run's train, along unit (dx, dy) in that frame, on the roof or below. `left`: rounds left (the player's).
   */
  | { type: 'ShotFired'; tick: number; shot: number; player?: PlayerId; guard?: number; car: number; x: number; y: number; dx: number; dy: number; roof: boolean; left?: number }
  /** Combat test: a shot stopped: it hit someone, a wall, cover took it, or it ran out of range (car frame of where it stopped). */
  | { type: 'ShotEnded'; tick: number; shot: number; car: number; x: number; y: number; why: 'hit' | 'wall' | 'cover' | 'range' }
  /** Combat test: the player's shot hit guard `guard`, leaving it `hp` hit points. */
  | { type: 'GuardHit'; tick: number; player: PlayerId; guard: number; car: number; hp: number }
  /** Combat test: guard `guard` is knocked out for the rest of the robbery. */
  | { type: 'GuardDowned'; tick: number; player: PlayerId; guard: number; car: number }
  /** Combat test: guard `guard` stopped to aim at the player (its red aim line shows for `combat.guards.aimSec`). */
  | { type: 'GuardAiming'; tick: number; guard: number; player: PlayerId }
  /** Combat test: the revolver is loaded again (`rounds` in it). */
  | { type: 'GunReloaded'; tick: number; player: PlayerId; rounds: number; spare?: number }
  /** Combat test: the player put `item` in hand on the item wheel. */
  | { type: 'ItemEquipped'; tick: number; player: PlayerId; item: HandItem };

/** A run end's heat roll: `hit` when `roll` < `chance`. */
/** The run end's heat roll (M6b). `skipped`: the run already gained wanted, so with `wanted.heatRollStacks` off it doesn't roll (hit stays false). */
export interface HeatRoll { chance: number; roll: number; hit: boolean; skipped?: true }

export type GuardAwareness = 'unaware' | 'suspicious' | 'alert';
/** What knocked a player off the train: a trackside rock on a ledge, a bad roof jump, or a slip on a curve. */
export type FallCause = 'rock' | 'jump' | 'slip';
/** A car's front or rear end, where its end platform and ladder are. */
export type CarEnd = 'front' | 'rear';

/** Where a jump from the horse lands: a side door, an end platform, or a side ladder up to the roof (issue #60). */
export type BoardingTargetKind = 'door' | 'platform' | 'ladder';

/**
 * A guard aboard the committed train (phase 2 M3: perception, no combat). Positions are in its
 * car's frame like the player's; `fx, fy` is its unit facing in that frame (+x toward the rear,
 * +y toward the right side), turned at `ai.turnRateDegPerSec`.
 */
/**
 * Guards walking between cars (Devlin, 2026-10-28): with chance `walkerChance` a train gets one
 * walker, a patrolling guard that walks the whole train end to end; then `share` of the other
 * patrolling guards walk rounds to a stop in each car up to `reachCars` either side of their own.
 */
export interface RoundsConfig { share: number; reachCars: number; walkerChance: number }

export interface GuardState {
  id: number;
  car: number;
  x: number;
  y: number;
  fx: number;
  fy: number;
  state: GuardAwareness;
  /** The spawn: its car, the cell centre, and the facing a guard without a patrol keeps on watch. */
  post: { car: number; x: number; y: number; fx: number; fy: number };
  /** Patrol route name in the post car's template, or null to stand watch. */
  patrol: string | null;
  /**
   * Rounds between cars (`ai.rounds`): a stop in each car it visits (car frame, in train order), or
   * null for a guard that keeps to its own car's route. With rounds, `waypoint` is the stop it walks toward.
   */
  rounds: { car: number; x: number; y: number }[] | null;
  /** The train's walker (`ai.rounds.walkerChance`): rounds over every car at `ai.rounds.walkerSpeedTilesPerTick`. */
  walker: boolean;
  /** Stopped to talk to guard `with` for `ticks` more (`ai.talk`), or null; then `talkCooldownTicks` before it talks again. */
  talk: { ticks: number; with: number } | null;
  talkCooldownTicks: number;
  /** The route cell it walks toward, and which way along the route it is going. */
  waypoint: number;
  dir: 1 | -1;
  /** Ticks left of the pause at a route end. */
  waitTicks: number;
  /** Ticks of seeing the player while suspicious, toward `ai.alertAfterTicks`. */
  sightTicks: number;
  /** Ticks since it last saw or heard the player, toward calming down. */
  calmTicks: number;
  /**
   * Ticks an alert guard has gone without seeing or hearing the player. At `ai.loseSightTicks` it
   * gives up the chase: still alert, it walks to where it last knew the player was and looks round.
   */
  lostTicks: number;
  /** Where it last saw or heard the player (car frame; `roof` when they were on the roof), or null. */
  lastKnown: { car: number; x: number; y: number; roof: boolean } | null;
  /** Up on a car's roof (car `car`, at x, y on it); false on the deck: inside, a platform, a ledge or the coupling. */
  roof: boolean;
  /** Climbing a ladder of car `car`'s `end`: ticks left, then it is at the other end of it. */
  climb: { ticks: number; car: number; end: CarEnd } | null;
  /** Set once it has spotted the player since it was last unaware, so the heat comes once per sighting. */
  spotted: boolean;
  /** Slipping on a roof on a curve: sliding toward side `dir` for `ticks` more, then it has caught itself; `cooldown` ticks before the next. */
  slip: { dir: 1 | -1; ticks: number } | null;
  slipCooldownTicks: number;
  /** Jumping the gap between roofs (`outside.roof.guardJump`): train x from and to over `total` ticks, landing on car `toCar`'s roof or short on the platform. */
  jump: { ticks: number; total: number; fromLx: number; toLx: number; toRoof: boolean; toCar: number } | null;
  /** Set once it has gone alert this run with `ai.guardMemory` on: it remembers you (more sight and hearing) until the run ends. */
  remembers?: true;
  /** A lawman from town `law` (town law): he walks back through the train from the car he stepped onto and steps off at the far sign. */
  law?: string;
  /**
   * Searching where it lost you (`ai.search`), for the `lastKnown` it was started from (`from`):
   * `reach` walking to that spot (`ticks` spent so far), then `look` checking `spots` in order
   * (`spot` is the next; `peek` ticks left looking at it, -1 until it gets there) with `ticks` left of the look-around.
   * `done` once the look-around is over; a new sight or sound of the player clears it.
   */
  search?: GuardSearch | null;
  /** Combat test: hit points left (`combat.guards.hitPoints`), set at the first hit. */
  hp?: number;
  /** Combat test: knocked out for the rest of the robbery; it neither sees, hears, moves nor catches. */
  down?: true;
  /** Combat test: aiming at the player (`aimTicks` left, then it fires), and ticks before it can aim again. */
  gun?: { aimTicks: number; cooldownTicks: number };
}

/** A hiding place a searching guard checks: where it stands (car frame) and the ways it looks from there. */
export interface SearchSpot { car: number; x: number; y: number; looks: [number, number][] }

export interface GuardSearch {
  from: { car: number; x: number; y: number; roof: boolean };
  phase: 'reach' | 'look';
  ticks: number;
  spots: SearchSpot[];
  spot: number;
  peek: number;
  done: boolean;
}

export interface PersistentState {
  wantedLevel: number;
  bank: number;
  lifetimeEarned: number;
  /**
   * `lifetimeEarned` when the current outlaw's life began: the host sets it from the life record at
   * the start, and the sim sets it when a life ends. Absent, the whole save counts as one life. Cash earned this life is the difference (Devlin,
   * 2026-12-16: cabooses get rarer with it).
   */
  lifeEarnedAtStart?: number;
}

/** Where a player's day stands, so a host can carry it across a page reload (`life.resumeOnReload`). */
/** `stash` (camping doc): the loot waiting at camp to bank on the stage home, so a reload keeps it. */
export interface DayState { day: number; health: number; trainsToday: number; stash?: Saddlebag; /** G8: ticks into the day (absent in older saves: dawn). */ dayTicks?: number }

/** The boarding meter: a marker sweeping back and forth over a track from 0 to 1. */
export interface MeterState {
  /**
   * How far through one back-and-forth the marker is, 0 to 1. It advances by 1 / period each
   * tick in boarding range (slower when speed matched) and is 0 out of range.
   */
  phase: number;
  /** Centre of the good zone (the perfect zone sits in its middle), re-rolled after each jump. */
  zoneCentre: number;
}

export interface PlayerRunState {
  meter: MeterState;
  boardingAttempts: number;
  /** Ticks of good-landing stumble left; walk speed is scaled while above 0. */
  stumbleTicks: number;
  /** Item ids carried, in pickup order; a `drop` slot indexes this. */
  carried: string[];
  /** The search in progress: which loot and how many ticks E has been held on it. */
  search: { loot: number; ticks: number } | null;
  /** Set when a search ends (taken, refused or moved away) while E is still held; cleared on release. */
  searchLatched: boolean;
  /** Crouching aboard (C): slower, quieter, hidden behind cover. Cleared on leaving the train. */
  crouched: boolean;
  /**
   * Climbing a ladder of car `car`'s `end` (sneaking PR 3), or its roof hatch (`end: 'hatch'`): ticks left, then on the roof (`to: 'roof'`)
   * or the deck. With `side`, it is that side's ladder up the car's long wall (`outside.roof.sideLadder`): always up, to the roof.
   */
  climb: { ticks: number; car: number; end: CarEnd | 'hatch'; to: 'roof' | 'deck'; side?: 'left' | 'right' } | null;
  /** Distraction rocks thrown this run (G, `verbs.throw.perRun` each run). */
  throwsUsed: number;
  /** Ticks left of the noise of a whistle for the horse (`ai.noise.whistleRadiusTiles`). */
  whistleTicks: number;
  /** In the air after a roof jump: ticks left, and the step per tick in the takeoff car's frame. */
  air: { ticks: number; vx: number; vy: number } | null;
  /** Slipping on a roof on a curve: sliding toward side `dir` (car-frame y) until leaned against for `outside.roof.slip.leanSec`. */
  slip: { dir: 1 | -1; leanTicks: number } | null;
  /** Ticks after a recovered slip before another can start. */
  slipCooldownTicks: number;
  /** Ticks left of the thud of a roof landing, heard `outside.roof.noise.landRadiusTiles` away. */
  thudTicks: number;
  /** The revolver, with `combat.enabled` (combat test); absent otherwise, so the default game's state is unchanged. */
  gun?: GunState;
}

/** The player's revolver (combat test). */
export interface GunState {
  /** What is in hand (item wheel): a click throws with `rock`, fires with `revolver`, does nothing with `hands`. */
  hand: HandItem;
  /** Ticks left of drawing the revolver before it can fire. */
  drawTicks: number;
  /** Rounds in the cylinder. */
  rounds: number;
  /** Spare rounds left for reloads; absent when spare ammo is unlimited. */
  spare?: number;
  /** Ticks before the next shot (`combat.player.shotGapSec`). */
  gapTicks: number;
  /** Ticks left of a reload, or 0 when not reloading. */
  reloadTicks: number;
  /** Shots fired this run; any lets guards shoot back under `combat.guards.afterPlayerFires`. */
  fired: number;
  /** Shots that hit a guard this run. */
  hits: number;
}

/** A shot in flight (combat test), in train coordinates like a guard's walker, so it moves with the train. */
export interface ShotState {
  id: number;
  /** Who fired it: the player, or a guard. */
  player?: PlayerId;
  guard?: number;
  lx: number;
  y: number;
  /** Unit direction of travel. */
  dx: number;
  dy: number;
  /** Tiles it can still fly. */
  left: number;
  /** Fired up on the roofs (open air: only range ends it) or below. */
  roof: boolean;
  /** The grid cell it was last in, so cover is rolled once per cell it enters. */
  cell: number;
}

/** A loot item lying in the committed train: placed by run generation, or dropped by a player. */
export interface LootState {
  id: number;
  /** Car index in the train, and the cell centre in that car's frame. */
  car: number;
  x: number;
  y: number;
  item: string;
  /** On a slot tagged hidden and not yet searched: drawn as a plain stash; searching it reveals the item and clears this. */
  hidden: boolean;
  taken: boolean;
}

export interface RunState {
  runNumber: number;
  startedTick: number;
  /** The committed (pinned) train. */
  trainId: string;
  phase: Exclude<RunPhase, 'idle'>;
  /**
   * Seconds left on the clock: the train's `countdown.baseSec` x `countdown.scale` at commit,
   * drained one second a second while `clockRunning` (U1; heat no longer speeds it up, G34).
   */
  countdownSec: number;
  /** The whole countdown the run started with, for the HUD's bar. */
  countdownTotalSec: number;
  /** False until the clock starts: at commit, or on boarding with `countdown.startsAt: boarding`. */
  clockRunning: boolean;
  /**
   * On an open line with trainClock `next-town`: the town id (or `end` on a line without an end
   * town) the clock counts down to. The clock is then the train's time to reach it, worked out from
   * where the train is each tick, and heat does not speed it up.
   */
  clockTo?: string;
  /**
   * Town law: the town whose lawmen are boarding or aboard this train. `boardAt`: where each steps on, as
   * a share along the guarded cars, or `LAW_FROM_BACK` (-1) for one who steps on at the back and walks forward (`townLaw.boardAt` plus the heat band's extras, fixed when the law
   * arrived); `boarded`: which of them have stepped on (or were already off when the run began).
   */
  law?: { town: string; boardAt: number[]; boarded: boolean[]; outsideTicks?: number };
  /** Ticks expiry has waited in the grace window so far (U3), up to `countdown.graceTicks`. */
  graceTicks: number;
  /** Times a guard threw the player off this run; each adds `wanted.perThrowOff` at the run's end. */
  thrownOffs: number;
  /** 0 to `heat.maxHeat`; only raiseHeat changes it, and it only goes up (G52). */
  heat: number;
  /** Integer keys only, so key order is stable. */
  players: Record<PlayerId, PlayerRunState>;
  /** Loot in the committed train, by ascending id. */
  loot: LootState[];
  nextLootId: number;
  /** Guards aboard the committed train, by ascending id. */
  guards: GuardState[];
  /** The riderless horse while the player is aboard (U4). */
  horse: HorseCall;
  /** Cars of the committed train with a roof hatch (`outside.roof.hatch`), fixed at commit. */
  hatchCars: number[];
  /** Shots in flight (combat test); absent until the first shot, so the default game's state is unchanged. */
  shots?: ShotState[];
  /** The next shot's id. */
  nextShotId?: number;
}

/** The extraction horse's state, in the run so a snapshot resumes it mid-extraction. */
export interface HorseCall {
  state: HorseCallState;
  /** The side of the train it rides up on. */
  side: TrainSide;
  /** Ticks at least before a `leaving` horse is removed (only once off screen, see extraction.ts offScreen); ticks in the pace window while `alongside`. */
  ticks: number;
  /** Ticks before another whistle works, after the pace window ends. */
  cooldownTicks: number;
  whistles: number;
  /** Tick of the last whistle and the delay it drew, for the optional HUD timer. */
  whistleTick: number;
  delaySec: number;
  /** Set while it cannot reach the player's car; the HUD says so. */
  blocked: 'no path' | 'stuck' | null;
  /** Closest it has got to its target since it last made progress, and the ticks since then. */
  bestDistance: number;
  stuckTicks: number;
  /** Path tiles (row * map cols + column) toward the target; empty to ride straight there. */
  path: number[];
  /** Ticks until the path is planned again. */
  replanTicks: number;
  /** Plans until the wide path search may run again (see extraction.ts WIDE_EVERY); absent at first. */
  wideIn?: number;
  /** Stuck, with `extraction.unstick: reroute`: backing off toward (x, y) for `ticks` more, before planning a new way. */
  backOff: { x: number; y: number; ticks: number } | null;
  /** Mount jumps made this run. */
  mountAttempts: number;
}

/**
 * Where a player is. `world` while mounted, with x and y following the horse; `car:<trainId>:<index>`
 * aboard, with x along the car's cells (0 at the front) and y across them (0 on the left side).
 */
export interface Placement {
  frame: string;
  x: number;
  y: number;
  layer: 'ground' | 'interior' | 'roof';
}

/** What an in-place cancel keeps for a later commit to the same train. */
export interface ResumeRun {
  trainId: string;
  startedTick: number;
  countdownSec: number;
  countdownTotalSec: number;
  clockRunning: boolean;
  clockTo?: string;
  graceTicks: number;
  heat: number;
  health: number;
  meter: MeterState;
  boardingAttempts: number;
}

export interface PlayerState {
  id: PlayerId;
  /** The horse this player rides; every player starts mounted in phase 1. */
  horseId: number;
  /** Latest intents. Commands only arrive when they change, so they persist here. */
  move: { x: number; y: number };
  steer: { x: number; y: number };
  /** E is held (search). */
  interactHeld: boolean;
  placement: Placement;
  /**
   * The commit prompt's timer: the train it asks about (to commit while idle, or to switch to
   * during a run with `commit.promptSwitch`) and how many ticks the rider has stayed in range of it.
   * Null when no such train is in range.
   */
  commitTimer: { trainId: string; ticks: number } | null;
  /** The train an in-place cancel or an extraction just left: only E commits to it until the rider leaves its commit range. */
  commitHold: string | null;
  /** The train whose commit prompt Esc declined (Devlin, 2026-12-11): held like `commitHold`, and the prompt hides until you ride out of range. */
  commitDeclined?: string;
  /**
   * Runs cancelled in place, one per train: committing to that train again picks up where it
   * left off, so Esc cannot reset the clock or reroll the meter. Cleared when a run ends any other way (Esc aboard, quick retry, escape, death, expiry).
   */
  resumeRuns: ResumeRun[];
  /**
   * Health. With `health.scope: day` (the default) it lasts the whole day: runs don't refill it and
   * dying starts a new day at full health. With `run` each commit refills it, as before.
   */
  health: number;
  /** The day number, from 1; dying or dusk ends the day (`DayEnded`) and starts the next. */
  day: number;
  /** Runs ended this day that count toward `life.trainsPerDay` (not cancels, retries or practice). */
  trainsToday: number;
  /**
   * G8 day clock: ticks since dawn. Runs to nightfall (`day.lengthSec`), holds there while a run is on,
   * then counts the grace to make camp. Only moves with `day.clock` on.
   */
  dayTicks: number;
  /** Ticks before another collision can hurt, so one crash costs health once. */
  hitCooldownTicks: number;
  /** What the last hit cost; inside the cooldown only a harder hit costs more, and only the difference. */
  lastHitDamage: number;
  /**
   * Loot got off a train but not yet banked (stakes PR, `bank.atCamp`): its value (wanted bonus
   * included), item count and the robberies it came from. Making camp banks it; dying loses it and
   * hard crashes spill some. Not saved across a reload.
   */
  saddlebag: Saddlebag;
  /**
   * Loot moved off the horse at camp (`bank.campStash`): safe from crashes and throw-offs, lost if you
   * die, banked by taking the stage home from a town.
   */
  stash: Saddlebag;
  /** C is held to make camp, and for how many ticks it has been held where camping is allowed. */
  campHeld: boolean;
  campHoldTicks: number;
  /** Where the rider made camp, until they ride `bank.campLeaveTiles` from it or commit to a train; null when not at camp. */
  campedAt: { x: number; y: number } | null;
  /** The train the rider last robbed (a run ended with loot): it must not see you when you make camp. */
  robbedTrain: string | null;
  /** Set when a run end added wanted today, so `wanted.decay: per-quiet-day` skips the next day's decay; cleared at each new day. */
  wantedGainedToday?: true;
}

export interface Saddlebag { value: number; items: number; runs: number }

export interface HorseState {
  id: number;
  x: number;
  y: number;
  /** Unit heading; turned by the per-tick rotation constants, never by angle. */
  hx: number;
  hy: number;
  /** Tiles per second along the heading, 0 to `horse.maxSpeed`. */
  speed: number;
  /** Target speed for the cruise throttle model, tiles per second. */
  cruiseTarget: number;
  /** Ticks of stun left after a failed jump: no steering or throttle, speed held. */
  stunTicks: number;
  /** Ticks left of a boost (handlingModel `arcade-boost`), then ticks of cooldown before the next. */
  boostTicks: number;
  boostCooldownTicks: number;
  /**
   * `physical` rides the map, ridden or riderless (running off after boarding, or called by the
   * whistle). `away` is out of the world: not simulated and not drawn (U4).
   */
  mode: 'physical' | 'away';
}

export interface TrainState {
  /** Instance id, the `trainId` that `startRun` will name. */
  id: string;
  /** Key into `config.trains`. */
  type: string;
  /** The route it runs on, when the map placed it; otherwise the one its config names. */
  route?: string;
  /** Distance of the engine's front along its route, wrapped. */
  d: number;
  /** Set when a run commits to this train (M3); the scheduler never replaces a pinned train. */
  pinnedBy: PlayerId | null;
  /**
   * Car template ids, engine first. Picked from the train type's layouts by the seed and the next
   * run number, so the train a run commits to has the layouts of that run's seed; re-picked for
   * every free train when a run ends, except that caboose presence stays fixed for the train.
   */
  cars: string[];
  /** Set by a cash-out: no commit or switch to this train until `untilTick` (null: never). */
  doorsClosed?: { untilTick: number | null };
  /** G8: marked at dusk as the day's last train (richer, better guarded); cleared when a robbery of it ends. */
  lastTrain?: true;
}

export interface WorldState {
  trains: TrainState[];
  horses: HorseState[];
  /**
   * Ticks the open line's timetable runs ahead of the sim tick: each night that passes (making camp,
   * the stage home, nightfall) moves it on by `day.nightSkipSec`, so the trains are new by morning.
   * Absent until the first night.
   */
  lineSkipTicks?: number;
}

export type Steering = 'screen' | 'heading';
/** guardCatch variant group: `heat-only` guards only raise heat; `thrown-off` alert guards chase and throw the player off. */
export type GuardCatch = 'heat-only' | 'thrown-off';
export type ThrottleModel = 'hold' | 'coast' | 'cruise';

/**
 * The resolved config values the sim reads. `@train-robber/config`'s ResolvedConfig
 * satisfies this structurally, so the sim does not depend on the config package.
 */
/** What a player's shot does to the guards beyond earshot (`combat.shot.restOfTrain`). */
export interface ShotHeardFar { remember: boolean; respond: 'none' | 'suspicious' | 'alert' }

export interface SimConfig {
  hash: string;
  values: {
    sim: { tickRateHz: number };
    player: { speedTilesPerTick: number; crouch: { speedScale: number } };
    world: { mode: 'separate' | 'continuous' };
    /**
     * `auto`: an idle player commits as soon as a train is in range, with no key press.
     * `switchRangeTiles`: how close another train must be to switch the commitment to it with Tab.
     * `autoSwitch`: during a run, riding `autoSwitchMarginTiles` closer to another free train within
     * `rangeTiles` than to the committed one switches to it, with no key press.
     */
    commit: { rangeTiles: number; timerSec?: number | null; switchTimerSec?: number | null; closeRangeTiles?: number | null; promptSwitch: boolean; cancelInPlace: boolean; switchRangeTiles: number; autoSwitch: boolean; autoSwitchMarginTiles: number };
    boarding: {
      rangeTiles: number;
      speedToleranceTilesPerSec: number;
      meter: { sweepPeriodTicks: number; matchedSweepPeriodTicks: number; zoneWidths: readonly [number, number] };
      failure: { stunTicks: number; damageFraction: number; horseSpeedScale: number };
      landing: { stumbleTicks: number; stumbleSpeedScale: number; goodStumbleInTiles: number };
      targets: { doors: boolean; platforms: 'none' | 'caboose' | 'train-end' | 'all'; sideLadders: boolean };
      ladderPerfectOnly: boolean;
      doorPeek: { enabled: boolean; rangeTiles: number; coneHalfAngleDeg: number; coneCos: number; sightTiles: number; nearOpeningTiles: number };
    };
    /** `scope`: `day` keeps one health bar until you die, `run` refills it at every commit. */
    health: { max: number; scope: 'day' | 'run' };
    /** One outlaw's life: `permadeath` makes dying end it; `trainsPerDay` runs make a day, `days` days a life (0: no limit). */
    life: { mode: 'day' | 'permadeath'; trainsPerDay: number; days: number; tickets: readonly { id: string; name: string; price: number }[] };
    /**
     * G8 day clock (2026-11-12): dawn to nightfall in `lengthSec`, the last `duskSec` of it dusk, when the
     * day's last train is marked. After nightfall, `nightGraceSec` to make camp, or lose `nightLossShare`
     * of the saddlebag and the day ends where you are.
     */
    day: {
      clock: boolean; lengthSec: number; duskSec: number; nightGraceSec: number; nightLossShare: number; dawnHour: number; nightfallHour: number; campTimelapseSec: number; nightSkipSec: number;
      lastTrain: { enabled: boolean; lootMult: number; extraGuards: number; startHeat: number };
    };
    /**
     * Running into a train or blocked ground. On a run, from `minImpactTilesPerSec`; off a run (day
     * scope only), only from `offRunMinImpactTilesPerSec`, with no scrapes.
     */
    collision: { damageFraction: number; obstacleDamageFraction: number; scrapeDamageFraction: number; minImpactTilesPerSec: number; fullImpactTilesPerSec: number; offRunMinImpactTilesPerSec: number; cooldownTicks: number; obstacleCanKill: boolean };
    // dev-only: dev flag the `playtest` block, including initialLifetimeEarned.
    playtest: { quickRetry: boolean; quickRetryGapTiles: number; debugHeatStep: number; initialLifetimeEarned: number | null; edgeGuards: boolean; endDayKey: boolean; startAboard: boolean };
    /** The whistle, the riderless horse and the mount jump (U4, G3, G11, G12, G14, G15, G24). */
    extraction: {
      /** Arrival delay range, seconds; the horse starts delay x (horse.maxSpeed - train speed) behind the last car. */
      arrivalDelaySec: readonly [number, number];
      paceWindowTicks: number;
      rewhistleCooldownTicks: number;
      laneOffsetTiles: number;
      /** How long the horse drops back after the pace window before it is removed. */
      dropBackTicks: number;
      /** Within this of its lane point beside the player's car, the horse counts as arrived. */
      alongsideRangeTiles: number;
      /** The horse must be this close to the door for a mount jump. */
      mountRangeTiles: number;
      /** The player must stand this close to a side door (on the horse's side) to mount, or for grace. */
      doorReachTiles: number;
      meter: { sweepPeriodTicks: number; zoneWidths: readonly [number, number] };
      mountSpill: MountSpill;
      /** Share of carried value a good mount loses under `mountSpill: share`. */
      spillShare: number;
      /** No progress toward its target for this long and the horse counts as stuck. */
      stuckTicks: number;
      /** Farther than this from its lane point (off screen), the riderless horse ignores rocks and water; 0 never. */
      passThroughBeyondTiles: number;
      /** How long a good mount stuns the horse. */
      goodMountStunTicks: number;
      /** The pace window counts down only while the horse is this close to its lane point and keeping up. */
      paceClockRangeTiles: number;
      /** Alongside, falling this far behind its lane point makes it `approaching` again, with a fresh window when back. */
      paceResetTiles: number;
      /** The called horse's top speed on mud, as a share of its top speed. */
      mudSpeedScale: number;
      /** A stuck horse backs off and plans a new way (`reroute`), or keeps pushing (`off`). */
      unstick: 'reroute' | 'off';
    };
    countdown: { enabled: boolean; startsAt: 'commit' | 'boarding'; scale: number; graceTicks: number; trainClock: 'fixed-countdown' | 'next-town'; lineClock?: 'town' | 'fixed'; townClock?: { enabled: boolean; from: 'engine' | 'last-car'; minTicks: number; near: 'skip' | 'refuse' } };
    /** Town limits, yard speed and lawmen (see the game.json schema). Absent or off: towns end the run as G6 shipped. */
    townLaw?: {
      enabled: boolean; limitsBeforeTiles: number; limitsAfterTiles: number; yardTailTiles: number; yardSpeedTilesPerTick: number;
      easeTiles?: number; walkTilesPerTick?: number; outsideSeenTicks?: number; quietAfterTicks?: number;
      boardAt: readonly number[]; boardAtByHeatBand: readonly (readonly number[])[]; fromBackByHeatBand?: readonly number[]; pauseTicks: number; catchEndsRun: boolean;
      witness: { heatShare: number }; promptOnlyInLimits: boolean;
    };
    heat: {
      maxHeat: number;
      /** Low / mid / high band edges as shares of maxHeat. */
      bandEdgeShares: readonly number[];
      sources: { shotFired: number; alarmRaised: number; playerSpotted: number; actorKilled: number; lootTaken: number };
      /** Multiplies each item's own `heat` (or `sources.lootTaken`) when it is taken. */
      lootHeatScale: number;
      /** Off when null or absent. */
      boardingResistanceAt?: number | null;
    };
    /** Wanted level 0 to `maxLevel` (phase 2 M5). `forceLevel` set: practice runs at that level that save nothing. */
    /** `perHeatRoll`, `decay`, `decayPerDay` and `practiceMoves`: phase 2 M6b. */
    wanted: { maxLevel: number; guardBonus: readonly number[]; forceLevel?: number | null; perThrowOff: number; perHeatRoll: number; heatRollStacks: boolean; decay: WantedDecay; decayPerDay: number; practiceMoves: boolean; lootBonusPerLevel: number };
    /** Making camp (stakes PR): see `Saddlebag` and rules/bank.ts. */
    bank: {
      atCamp: boolean; campHoldTicks: number; campStopSpeedTilesPerSec: number; campLeaveTiles: number;
      campDistanceTiles: number; campDistancePerWantedTiles: number; coverDistanceScale: number; coverRadiusTiles: number; coverMinTiles: number; campGroundRadiusTiles: number;
      trainSightTiles: number; crashSpillShare: number; crashSpillMinImpactTilesPerSec: number;
      campStash: boolean; campFee: number; campFeePerWanted: number; campFeeMaxShare: number; campHeals: boolean; stageHome: boolean; stageTownTiles: number;
    };
    /** `heatRoll`: the run end rolls heat for +`wanted.perHeatRoll` wanted (G37). */
    outcomePolicy: {
      died: { bankRunLoot: boolean; wantedDelta: number; heatRoll: boolean; bankLossFraction: number; reset: readonly ('wantedLevel' | 'bank' | 'lifetimeEarned' | 'upgrades')[] };
      cancelled: { bankRunLoot: boolean; wantedDelta: number; heatRoll: boolean };
      expired: { bankRunLoot: boolean; wantedDelta: number; heatRoll: boolean };
      extracted: { bankRunLoot: boolean; wantedDelta: number; heatRoll: boolean };
      cashedOut: { bankRunLoot: boolean; wantedDelta: number; heatRoll: boolean };
      caught: { bankRunLoot: boolean; wantedDelta: number; heatRoll: boolean };
    };
    /**
     * F on the horse mid-run: end the run and bank the loot. With `closeDoors` a cash-out shuts that
     * train's doors, and with `closeDoorsOnThrownOff` being thrown off does; a shut train cannot be
     * boarded, committed or switched to for `doorsReopenTicks` (0: never).
     */
    cashOut: { enabled: boolean; closeDoors: boolean; closeDoorsOnThrownOff: boolean; shutDoorsEndRun: boolean; doorsReopenTicks: number };
    horse: {
      /** Tiles per second. */
      maxSpeed: number;
      /** Tiles per second squared. */
      accel: number;
      brake: number;
      dragTilesPerSec2: number;
      cruiseTargetRateTilesPerSec2: number;
      slowZoneSpeedScale: number;
      waterSpeedScale: number;
      turnRateCosPerTick: number;
      turnRateSinPerTick: number;
      steering: Steering;
      throttleModel: ThrottleModel;
      /** After boarding the riderless horse runs off for this long, then leaves the world. */
      runOffTicks: number;
      /** handlingModel `arcade-boost`: a burst to `topSpeedScale` x maxSpeed for `durationTicks`, then `cooldownTicks`. */
      boost: { enabled: boolean; durationTicks: number; cooldownTicks: number; topSpeedScale: number; accelTilesPerSec2: number };
      shy: { enabled: boolean; steer: boolean; turnTicks: number; lookaheadSec: number; minLookTiles: number; safeSpeedTilesPerSec: number; brakeTilesPerSec2: number };
    };
    /** Light guards (phase 2 M3): patrol, sight, noise and awareness; `guardCatch` is what an alert guard does. */
    ai: {
      /** False: no guards on any train (guards variant `none`). On when absent. */
      guardsEnabled?: boolean;
      guardCatch: GuardCatch;
      patrolSpeedTilesPerTick: number;
      patrolPauseTicks: number;
      chaseSpeedTilesPerTick: number;
      turnRateCosPerTick: number;
      turnRateSinPerTick: number;
      sight: { rangeTiles: number; ledgeRangeTiles: number; coneCos: number; crouchCoverMin: number };
      /** `searchRadiusTiles`: how far searching loot (holding E on a slot, hidden or not) carries, crouched or not. */
      /** `stumbleRadiusTiles`: how far the stumble after a good landing carries, moving or not (Devlin, 2026-10-20: loud, like running). */
      noise: { walkRadiusTiles: number; runRadiusTiles: number; crouchRadiusTiles: number; searchRadiusTiles: number; stumbleRadiusTiles: number; whistleRadiusTiles: number; whistleTicks: number };
      /** Guards no faster than the player could go (`ai.matchPlayerSpeed`). */
      matchPlayerSpeed: { outside: boolean; inside: boolean; scale: number };
      alertAfterTicks: number;
      calmTicks: number;
      alertCalmTicks: number;
      loseSightTicks: number;
      catchRangeTiles: number;
      thrownOffLootShare: number;
      thrownOffDamageFraction: number;
      fellLootShare: number;
      roofFallLootShare: number;
      suspiciousStepOutside: boolean;
      suspiciousApproach: boolean;
      /** Per heat band, low / mid / high (phase 2 M6b): see the game.json schema. `roundsBonusShare` raises `ai.rounds.share` (see heatRoundsSystem). */
      heatGuards: {
        enabled: boolean;
        sightBonusTiles: readonly number[];
        calmBonusTicks: readonly number[];
        searchBonusTicks: readonly number[];
        hearingScale: readonly number[];
        chaseBonusTilesPerTick: readonly number[];
        roundsBonusShare: readonly number[];
      };
      /** A guard that went alert: more in-car sight and hearing for the rest of the run. */
      guardMemory: { enabled: boolean; sightBonusTiles: number; hearingScale: number };
      /** Searching where a guard lost you: see `searchStep`. */
      search: {
        enabled: boolean; whenSuspicious: boolean; distractions: boolean; lookAroundTicks: number; reachTimeoutTicks: number; radiusTiles: number; maxSpots: number;
        peekTicks: number; afterSearch: 'stand' | 'sweep'; sweepTurnRateCosPerTick: number; sweepTurnRateSinPerTick: number; sweepTicks: number; speedTilesPerTick: number; places: { doors: boolean; gaps: boolean; cover: boolean };
      };
      /** Rounds between cars, the defaults a train type's `guards.rounds` can override; see `RoundsConfig`. */
      rounds: RoundsConfig & { pauseTicks: number; walkerSpeedTilesPerTick: number };
      /** Guards stop to talk when one on rounds meets another: see `startTalk`. */
      talk: { enabled: boolean; rangeTiles: number; durationTicks: number; cooldownTicks: number; sightScale: number };
    };
    /**
     * Outside the cars (sneaking PR 2): an end platform `platformDepthTiles` deep at each end of every
     * car, a `couplingGapTiles` gap between platforms crossed on a `gangwayWidthTiles` coupling plate,
     * and side ledges `ledgeWidthTiles` wide along both long sides (walkable while `ledges` is on).
     * Platforms and the gangway cap walking at `platformSpeedTilesPerTick`, ledges at
     * `ledgeSpeedTilesPerTick`; footsteps on a platform carry `platformNoise` times as far; moving on a ledge carries `ledgeNoiseRadiusTiles`, at any pace.
     * On a ledge, blocked ground (rocks) within `scrape.glanceTiles` outward of the player scrapes
     * them; blocked ground under them knocks them off (`scrape.knockOff`), a fall like thrown-off.
     */
    outside: {
      ledges: boolean;
      platformDepthTiles: number;
      couplingGapTiles: number;
      gangwayWidthTiles: number;
      ledgeWidthTiles: number;
      seeThroughDoorways: boolean;
      platformSpeedTilesPerTick: number;
      ledgeSpeedTilesPerTick: number;
      platformNoise: number;
      ledgeNoiseRadiusTiles: number;
      scrape: { glanceTiles: number; knockOff: boolean; closeDoors: boolean };
      /** The roof (sneaking PR 3): see `RoofConfig`. */
      roof: RoofConfig;
    };
    trains: Readonly<Record<string, TrainDef>>;
    trainMix: { mode: 'map' | 'all-mail' | 'mixed' | 'mostly-blank'; mailTrain: string; blankTrain: string; trainCount: number; blankShare: number };
    carry: { limitEnabled: boolean; slowdownEnabled: boolean; maxWeight: number; maxItems: number; slowdownFromWeight: number; minSpeedScale: number; prizeSpeedScale: number };
    verbs: { search: { searchTimeTicks: number; hiddenSearchTimeTicks: number; timeScale: number; walkSpeedScale: number; cancelRangeTiles: number; reachTiles: number; hiddenLoot: boolean }; throw: { perRun: number; rangeTiles: number; noiseRadiusTiles: number; checkTicks: number; overFurniture: boolean } };
    /** The combat test (`combat.enabled`): the player's revolver aboard and guards who shoot back; see rules/combat.ts. */
    combat: {
      enabled: boolean;
      player: { startHand: HandItem; rounds: number; spareRounds: number | null; drawTicks: number; shotGapTicks: number; reloadTicks: number; spreadDeg: number; runSpreadDeg: number };
      shot: { speedTilesPerTick: number; rangeTiles: number; hearTiles: number; restOfTrain: ShotHeardFar; hitRadiusTiles: number };
      guards: { alertOnDrawnGun: boolean; hitPoints: number; atHeatBand: number | null; afterPlayerFires: boolean; rangeTiles: number; aimTicks: number; cooldownTicks: number; damage: number; spreadDeg: number };
    };
    /** Scales every train's loot density (a balance knob, like countdown.scale). */
    loot: { densityScale: number; prizePlacement: 'any' | 'guarded'; prize: { searchTimeScale: number; searchNoiseTiles: number } };
    cellTypes: readonly CellTypeDef[];
    items: Readonly<Record<string, ItemDef>>;
    lootTables: Readonly<Record<string, LootTableDef>>;
    carTemplates: Readonly<Record<string, CarTemplateDef>>;
  };
}

/**
 * Walking on the roofs (sneaking PR 3). With `enabled`, a ladder stands on the end platform at each
 * `ladderEnds` end of every car, at row `ladderRow`; E within `ladderReachTiles` of it climbs for
 * `climbTicks`. Roofs walk at `speedTilesPerTick` running (walking is half; crouched is that times
 * `player.crouch.speedScale`). Footsteps on a roof carry `noise.*` to guards in the car below and on
 * roofs. A guard inside never sees the roof; one on a platform, the coupling or a ledge sees you within
 * `edgeSeenTiles` (crouched `crouchEdgeSeenTiles`) of the roof edge over them. With `guardsClimb`,
 * guards that heard or saw you up there climb up after you. Space jumps: `jump.airTicks` in the air
 * at your speed, plus `jump.pushTiles`; short of a roof you drop to the platform (stumbling for
 * `dropStumbleTicks`) or off the train. On a curve the pull (train speed² x curvature, tiles/s²)
 * times your share of top roof speed past `slip.thresholdTilesPerSec2` starts a slip: you slide
 * toward the outside at `slip.slideTilesPerTick` until you lean into the curve for `slip.leanTicks`.
 */
export interface RoofConfig {
  enabled: boolean;
  ladderEnds: 'both' | 'front' | 'rear';
  ladderCarShare: number;
  ladderRow: number;
  ladderReachTiles: number;
  climbTicks: number;
  sideLadder: { end: CarEnd | 'either'; fromEndTiles: number | readonly [number, number]; perTrain: number };
  climbSafeShare: number;
  speedTilesPerTick: number;
  noise: { walkRadiusTiles: number; runRadiusTiles: number; crouchRadiusTiles: number; landRadiusTiles: number; landTicks: number };
  edgeSeenTiles: number;
  crouchEdgeSeenTiles: number;
  guardSightTiles: number;
  guardsClimb: boolean;
  guardJump: { enabled: boolean; shortShare: number };
  dropStumbleTicks: number;
  jump: { airTicks: number; pushTiles: number; liftTiles: number };
  fallAlert: { enabled: boolean; cars: number; checkTicks: number; landedCar: boolean };
  slip: { enabled: boolean; thresholdTilesPerSec2: number; slideTilesPerTick: number; leanTicks: number; cooldownTicks: number; guards: boolean; guardCatchTicks: number };
  /** Roof hatches (core loop PR): which cars have one, how long going through takes, and E's reach. */
  hatch: { cars: 'prize' | 'all' | 'none'; share: number; climbTicks: number; reachTiles: number };
}

export interface TrainDef {
  route: string;
  speedTilesPerTick: number;
  engine: string;
  carType: string;
  carCount: number;
  layouts?: readonly string[];
  caboose?: string;
  /** The share of newly spawned trains with a caboose; always when absent. */
  cabooseShare?: number;
  /** The caboose share with nothing earned, falling to `cabooseShare` at `untilEarned` dollars earned. */
  cabooseEarly?: { share: number; untilEarned: number };
  requireSideDoors: 'both' | 'one' | 'off';
  /** At most this many of the train's cars get side doors (the long-train preset sets 2). */
  maxSideDoorCars?: number;
  /** The run's countdown is baseSec x countdown.scale, copied into the run at commit. */
  countdown: { baseSec: number };
  loot?: { table: string; density: number };
  /** Guards placed on the layouts' guard spawns at commit: `base`, plus the wanted level bonus from M5. */
  guards?: { base?: number; perCar?: number; perWantedLevel?: number; rounds?: Partial<RoundsConfig>; cabooseChance?: number };
  verbs: readonly string[];
}

export interface CellTypeDef { id: string; blocksMove: boolean; blocksSight: boolean; cover: number; noise?: number; opensOnInteract?: boolean; colour: string }
export interface ItemDef { name: string; value: number; weight: number; category: string; slotTags: readonly string[]; searchTimeTicks?: number; heat?: number }
export interface LootTableDef {
  items: readonly { item: string; weight: number }[];
  prizes?: { count: readonly [number, number]; items: readonly { item: string; weight: number }[] };
}
/** A car layout as `tools build-cars` writes it; cells are [col, row], col 0 at the front and row 0 on the left. */
export interface CarTemplateDef {
  carType: string;
  size: { cols: number; rows: number };
  legend: readonly string[];
  cells: readonly (readonly [number, number])[];
  entryPoints: readonly { id: string; side: 'left' | 'right' | 'front' | 'rear'; cell: readonly [number, number] }[];
  lootSlots: readonly { cell: readonly [number, number]; tags: readonly string[] }[];
  guardSpawns: readonly { cell: readonly [number, number]; facing: string; patrol?: string }[];
  /** Patrol routes by name: the cells a guard walks, in order. */
  patrols: Readonly<Record<string, readonly (readonly [number, number])[]>>;
}

export interface GameState {
  tick: number;
  seed: string;
  /** Snapshots store the config hash, not the config; restoring needs the same config. */
  configHash: string;
  /** Likewise for the map: its id and a hash of what the sim reads from it. */
  mapId: string;
  mapHash: string;
  /** Runs started so far; run seeds derive from the seed and this count. */
  runCount: number;
  /** Trains spawned so far; instance ids derive from it. */
  trainCount: number;
  rng: RngState;
  persistent: PersistentState;
  /** With `wanted.forceLevel` and `wanted.practiceMoves`: the session's practice wanted level once a run end or new day moved it (unset: still `forceLevel`). Never saved. */
  practiceWanted?: number;
  run: RunState | null;
  world: WorldState;
  players: PlayerState[];
}

export interface TickResult { tick: number; events: SimEvent[] }
