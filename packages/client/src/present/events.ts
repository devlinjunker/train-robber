import type { HeatCause, SimEvent } from '@train-robber/sim';
import type { ObstacleKind } from './obstacle';

export const PERFECT_COLOUR = 0x6bff8a, GOOD_COLOUR = 0xffb02e, HIT_COLOUR = 0xff3b30;
export const HIT_FLASH_SEC = 1.2, SCRAPE_FLASH_SEC = 0.4;

export function landingCue(result: 'perfect' | 'good'): { title: string; detail: string; colour: number; size: number; notice: string } {
  return result === 'perfect'
    ? { title: 'PERFECT!', detail: 'clean landing', colour: PERFECT_COLOUR, size: 40, notice: 'PERFECT LANDING: clean, full speed' }
    : { title: 'GOOD', detail: 'stumbling', colour: GOOD_COLOUR, size: 28, notice: 'Good landing: stumbling, slowed for a moment' };
}

export function collisionNotice(against: 'train' | 'obstacle', kind: 'crash' | 'scrape', amount: number, obstacle: ObstacleKind = 'rock', onLedge = false): string {
  const what = against === 'train' ? 'the train' : `a ${obstacle}`;
  if (onLedge) return `Scraped ${what} on the ledge: -${Math.round(amount)} health. Step inside to stay clear`;
  return `${kind === 'scrape' ? 'Scraped' : 'Crashed into'} ${what}: -${Math.round(amount)} health`;
}

export const HEAT_CAUSE_TEXT: Readonly<Record<HeatCause, string>> = {
  shotFired: 'shot fired', alarmRaised: 'alarm raised', playerSpotted: 'spotted', actorKilled: 'guard knocked out',
  lootTaken: 'loot taken', debug: 'debug key', witnessed: 'the town saw you board',
};

export const heatNotice = (delta: number, cause: HeatCause) => `+${Number.isInteger(delta) ? delta : delta.toFixed(1)} heat: ${HEAT_CAUSE_TEXT[cause] ?? cause}`;

export type PresentationEvent =
  | { type: 'notice'; text: string; kind: 'bad' | 'good' | 'warn' | 'info'; durationMs: number }
  | { type: 'sound'; sound: 'expired' | 'whistle' }
  | { type: 'flash'; target: 'hit'; durationSec: number; restart: boolean }
  | { type: 'flash'; target: 'landing'; result: 'perfect' | 'good' }
  | { type: 'flash'; target: 'train' }
  | { type: 'heat'; text: string; alarm: boolean };

export interface PresentationContext {
  autoSwitch: boolean;
  fallAlert: boolean;
  collision: { obstacle: ObstacleKind; onLedge: boolean };
  itemName: (id: string) => string;
  townName: (id: string) => string;
  placeName: (id: string) => string;
  clockTo: string | null;
  guardCatch: 'thrown-off' | 'heat-only';
  onRoof: boolean;
  spillShare: number;
  thrownOffLootShare: number;
  fellLootShare: number;
  lostOnThrow: string[];
  roofFallAlert: { enabled: boolean; landedCar: boolean };
  nowMs: number;
  lastClockTo: string | null;
  wantedOnExpiry: number;
  recentSpill: { what?: string; at: number } | null;
  cashOut: { closeDoors: boolean; doorsReopenSec: number };
  caughtTook: Extract<SimEvent, { type: 'RunEnded' }> | null;
  campRejection?: { distance: number; need: number; cover: boolean };
  day: {
    endCause: 'died' | 'camp' | 'home' | 'dusk' | 'endDay' | 'nightfall' | 'life';
    campNight: Extract<SimEvent, { type: 'LootStashed' }> | null;
    lost: string[];
    campHeals: boolean;
    totalDays: number;
  };
}

export function presentationEvents(event: SimEvent, context: PresentationContext): PresentationEvent[] {
  type NoticeKind = Extract<PresentationEvent, { type: 'notice' }>['kind'];
  const notice = (text: string, kind: NoticeKind, durationMs: number): PresentationEvent => ({ type: 'notice', text, kind, durationMs });
  const bonusText = (multiplier: number) => multiplier > 1 ? ` (x${Math.round(multiplier * 100) / 100} wanted bonus)` : '';
  const tookText = (ended: Extract<SimEvent, { type: 'RunEnded' }>) => ended.stashed > 0
    ? `$${ended.stashed} in your saddlebag${bonusText(ended.lootMultiplier)}: get well off the line and hold C to make camp and stash it`
    : `$${ended.cashOut} ${ended.practice ? '(practice: not banked)' : 'banked'}${bonusText(ended.lootMultiplier)}`;
  if (event.type === 'BoardingAttempt') {
    if (event.result === 'fail') return [notice(`jump ${event.attempt}: fail - thrown clear`, 'bad', 2000)];
    return [
      { type: 'flash', target: 'landing', result: event.result },
      notice(`jump ${event.attempt}: ${landingCue(event.result).notice}`, event.result === 'perfect' ? 'good' : 'warn', 2500),
    ];
  }
  if (event.type === 'MountAttempt') {
    if (event.result === 'fail') return [notice(`mount ${event.attempt}: fail - you slip back aboard`, 'bad', 2000)];
    return [
      { type: 'flash', target: 'landing', result: event.result },
      notice(`mount ${event.attempt}: ${event.result === 'perfect' ? 'PERFECT - clean getaway' : 'good - you lose some loot'}`, event.result === 'perfect' ? 'good' : 'warn', 2500),
    ];
  }
  if (event.type === 'DamageDealt' && event.cause === 'collision') {
    const durationSec = event.kind === 'scrape' ? SCRAPE_FLASH_SEC : HIT_FLASH_SEC;
    return [
      { type: 'flash', target: 'hit', durationSec, restart: false },
      notice(collisionNotice(event.against, event.kind, event.amount, context.collision.obstacle, context.collision.onLedge), 'bad',
        context.collision.onLedge ? 2500 : event.kind === 'scrape' ? 1000 : 2000),
    ];
  }
  // The combat test: a guard's shot, and a guard you knocked out.
  if (event.type === 'DamageDealt' && event.cause === 'shot') return [
    { type: 'flash', target: 'hit', durationSec: HIT_FLASH_SEC, restart: true },
    notice(`Shot! -${Math.round(event.amount)} health`, 'bad', 1500),
  ];
  if (event.type === 'GuardDowned') return [notice('Guard down: out of this robbery', 'good', 1800)];
  if (event.type === 'RunStarted') {
    return [
      { type: 'flash', target: 'train' },
      ...(event.resumed ? [notice('Back on the train you left: clock and meter carried over', 'info', 2000)]
        : event.practice ? [notice(`Practice run at wanted level ${event.wantedLevel}: nothing is saved`, 'info', 2500)] : []),
    ];
  }
  if (event.type === 'TrainSwitched') return [
    { type: 'flash', target: 'train' },
    notice(context.autoSwitch ? 'Switched to the closer train' : 'Switched train', 'info', 1500),
  ];
  if (event.type === 'HeatChanged') return [{ type: 'heat', text: heatNotice(event.delta, event.cause), alarm: event.cause === 'alarmRaised' }];
  if (event.type === 'ThrownOff') return [
    { type: 'flash', target: 'hit', durationSec: HIT_FLASH_SEC, restart: true },
    notice('A guard threw you off the train!', 'bad', 2500),
  ];
  if (event.type === 'FellOff') return [
    { type: 'flash', target: 'hit', durationSec: HIT_FLASH_SEC, restart: true },
    notice(`${event.cause === 'jump' ? 'Bad jump: you fell off the train!' : event.cause === 'slip' ? 'You slipped off the roof!' : 'A rock knocked you off the ledge!'}${event.cause !== 'rock' && context.fallAlert ? ' The guards nearby heard you fall' : ''}`, 'bad', 2500),
  ];
  if (event.type === 'CommandRejected' && event.command === 'camp') {
    const v = context.campRejection;
    if (!v) return [];
    return [notice(event.reason === 'too close to the line' ? `Too close to the line to camp: ${Math.floor(v.distance)} of ${Math.ceil(v.need)} tiles${v.cover ? '' : ' (cover lets you camp closer)'}`
      : event.reason === 'bad ground' ? 'Too wet to camp here: find dry ground away from water and mud'
      : event.reason === 'train sees you' ? 'The train you robbed can see you: get out of its sight or into cover'
        : event.reason === 'moving' ? 'Stop the horse to make camp' : event.reason === 'already camped' ? 'You are already camped here: ride off to break camp'
          : event.reason === 'run active' ? 'Not with a train committed: Esc first' : event.reason === 'not mounted' ? 'Make camp from the horse' : 'Making camp is turned off', 'warn', 2500)];
  }
  if (event.type === 'CommandRejected' && event.command === 'buyTicket') {
    return [notice(event.reason === 'not at camp' ? 'Make camp first to buy a ticket out' : event.reason === 'cannot afford' ? 'Not enough in the bank for that ticket' : `Ticket: ${event.reason}`, 'warn', 2000)];
  }
  if (event.type === 'RunEnded' && event.outcome === 'expired') {
    const to = event.town ?? context.lastClockTo;
    const why = event.endOfLine || to === 'end' ? 'The train reached the end of the line' : to ? `The train pulled into ${context.townName(to)}` : "Time's up";
    return [
      { type: 'sound', sound: 'expired' },
      notice(`${why}: run expired${context.wantedOnExpiry ? `, wanted level ${context.wantedOnExpiry > 0 ? '+' : ''}${context.wantedOnExpiry}${event.practice ? ' (practice: not saved)' : ''}` : ''}`, 'bad', 3500),
    ];
  }
  if (event.type === 'RunEnded' && event.outcome === 'extracted') {
    const spilled = context.recentSpill?.what && context.nowMs - context.recentSpill.at < 100 ? context.recentSpill : null;
    return [notice(spilled ? `Extracted: ${tookText(event)}. Lost ${spilled.what} on the landing` : `Extracted! ${tookText(event)}`, spilled ? 'warn' : 'good', spilled ? 4500 : 4000)];
  }
  if (event.type === 'RunEnded' && event.outcome === 'cashedOut') {
    return [notice(`Got away: ${tookText(event)}${!context.cashOut.closeDoors ? '' : context.cashOut.doorsReopenSec > 0 ? `. That train has shut its doors for ${context.cashOut.doorsReopenSec} s` : '. That train has shut its doors for good'}`, 'good', 4000)];
  }
  if (event.type === 'PersistentChanged' && event.outcome === 'caught') {
    const delta = event.after.wantedLevel - event.before.wantedLevel;
    const kept = context.caughtTook && context.caughtTook.cashOut + context.caughtTook.stashed > 0 ? `, ${tookText(context.caughtTook)}` : ', loot lost';
    return [notice(`Caught: thrown off and the doors shut. Run over${kept}${event.practice ? ' (practice: nothing saved)' : delta ? `, wanted level ${delta > 0 ? '+' : ''}${delta}` : ''}`, 'bad', 3500)];
  }
  if (event.type === 'LootBanked') return [
    notice(`Banked $${event.value} ${event.place === 'camp' ? 'at camp' : `taking the stage home from ${context.townName(event.place)}`}${event.practice ? ' (practice: not saved)' : ''}`, 'good', 3500),
  ];
  if (event.type === 'DayStarted') {
    const day = `Day ${event.day}${context.day.totalDays > 0 ? ` of ${context.day.totalDays}` : ''}`;
    if (context.day.endCause === 'camp') {
      const n = context.day.campNight;
      const heal = context.day.campHeals ? 'health refilled' : `camps don't heal (health ${Math.round(event.health)})`;
      const night = !n ? '' : `${n.value > 0 ? `$${n.value} into your stash, ` : ''}supplies -$${n.paid}${n.paid < n.fee ? ' (all you had)' : ''}, stash $${n.stash} (lost if you die). `;
      return [notice(`Made camp: ${night}${heal}. ${day} starts`, n && n.paid < n.fee ? 'warn' : 'good', 5000)];
    }
    if (context.day.endCause === 'home') return [notice(`Took the stage home: everything banked, health refilled. ${day} starts`, 'good', 4500)];
    if (context.day.endCause === 'nightfall') return [notice(`${context.day.lost.length ? `Night caught you in the open: lost ${context.day.lost.join(' and ')}. ` : ''}The night passes where you stopped (no healing). ${day} starts at dawn`, context.day.lost.length ? 'bad' : 'info', context.day.lost.length ? 5000 : 4000)];
    if (context.day.endCause === 'dusk') return [notice(`Dusk: that was the day's last train. Health refilled, ${day.toLowerCase()} starts`, 'good', 4000)];
    if (context.day.endCause === 'endDay') return [notice(`Day ended (K): day ${event.day} starts, health refilled`, 'info', 3000)];
    if (context.day.endCause === 'died') return [notice(`You died${context.day.lost.length ? `. Lost with you: ${context.day.lost.join(' and ')}` : ''}. Day ${event.day} starts back at the spawn, health refilled`, 'bad', context.day.lost.length ? 5000 : 3500)];
    return [];
  }
  if (event.type === 'RunEnded' && event.outcome !== 'caught') return [notice(event.outcome === 'died' ? 'You died - back to the spawn' : event.retry ? 'Quick retry: catch the train' : 'Run cancelled', event.outcome === 'died' ? 'bad' : 'info', 2500)];
  if (event.type === 'CommandRejected' && event.reason === 'nightfall') return [notice('Night has fallen: no more trains today. Make camp', 'warn', 2000)];
  // Clicking faster than the hammer comes back, or reloading a full gun, needs no notice.
  if (event.type === 'CommandRejected' && (event.command === 'fire' || event.command === 'reload')) {
    if (event.reason === 'reloading') return [notice('Reloading...', 'info', 800)];
    if (event.reason === 'drawing') return [notice('Drawing...', 'info', 600)];
    if (event.reason === 'out of ammo') return [notice('Out of ammo', 'warn', 1500)];
    return event.reason === 'not aboard' ? [notice('The revolver is for aboard the train', 'info', 1500)] : [];
  }
  if (event.type === 'CommandRejected' && event.command !== 'camp' && event.command !== 'buyTicket') {
    return [notice(`${event.command}: ${event.reason}`, 'bad', 1500)];
  }
  if (event.type === 'SaddlebagLost' && event.cause === 'crash') return [notice(`Crash! $${event.value} spilled from your saddlebag`, 'bad', 3000)];
  if (event.type === 'DuskStarted') return [notice(event.lastTrain ? 'Dusk: the last train of the day is out, marked LAST TRAIN. Richer, better guarded' : 'Dusk: the light is going', 'warn', 4000)];
  if (event.type === 'Nightfall') return [notice(event.onRun ? 'Nightfall: finish this robbery, then make camp' : `Nightfall: no more trains. Make camp within ${Math.round(event.graceSec)} s or lose part of your saddlebag`, 'warn', 4500)];
  if (event.type === 'WantedDecayed') return [notice(`New day: wanted level ${event.from} → ${event.to} (${event.rule === 'per-quiet-day' ? 'a quiet day' : 'a day passed'})${event.practice ? ' (practice: not saved)' : ''}`, 'good', 3500)];
  if (event.type === 'LootPickedUp') return [notice(`+ ${context.itemName(event.item)}: $${event.value}, weight ${event.weight}`, 'good', 1800)];
  if (event.type === 'LootRefused') return [notice(`${event.reason === 'too heavy' ? 'Too heavy' : 'Carrying too many items'}: ${context.itemName(event.item)} stays. X drops your last item`, 'bad', 2500)];
  if (event.type === 'LootRevealed') return [notice(`Found ${context.itemName(event.item)}: hold E again to take it`, 'good', 1800)];
  if (event.type === 'LootDropped') return [notice(`Dropped ${context.itemName(event.item)}`, 'info', 1500)];
  if (event.type === 'SearchCancelled' && event.reason === 'moved away') return [notice('Search lost: you moved away', 'warn', 1500)];
  if (event.type === 'HorseWhistled') return [
    { type: 'sound', sound: 'whistle' },
    notice(`You whistle: your horse comes up the ${event.side === 'left' ? 'left' : 'right'} side`, 'info', 2500),
  ];
  if (event.type === 'HorseSideChanged') return [
    { type: 'sound', sound: 'whistle' },
    notice(`You whistle: your horse crosses to the ${event.to === 'left' ? 'left' : 'right'} side`, 'info', 2000),
  ];
  if (event.type === 'HorseArrived') return [notice(`Your horse is alongside on the ${event.side === 'left' ? 'left' : 'right'}: get to a door and Space to jump`, 'good', 2500)];
  if (event.type === 'HorseDeparted') return [notice(`Your horse drops back. F whistles again in ${event.cooldownSec.toFixed(0)} s`, 'warn', 2500)];
  if (event.type === 'HorseBlocked') return [notice(`${event.reason === 'no path' ? 'Your horse cannot find a way to you' : 'Your horse is stuck'}: cross to the other side of the car and whistle (F)`, 'bad', 4000)];
  if (event.type === 'LootSpilled') {
    const what = event.items.length ? `${event.items.map(context.itemName).join(', ')} ($${event.value})` : `${Math.round(context.spillShare * 100)}% of your loot ($${event.value})`;
    return [notice(`Spilled ${what}`, 'warn', 2500)];
  }
  if (event.type === 'PlayerSpotted') return [notice('Spotted! A guard saw you', 'warn', 2000)];
  if (event.type === 'GuardLostTrack') return [notice('A guard lost you and is searching', 'good', 2000)];
  if (event.type === 'GuardStateChanged' && event.to === 'alert') {
    return [notice(context.guardCatch === 'thrown-off' ? 'Alarm! A guard is coming for you' : 'Alarm! A guard raised the alarm', 'bad', 2200)];
  }
  if (event.type === 'GuardStateChanged' && event.to === 'suspicious' && event.cause === 'noise' && context.onRoof) {
    return [notice('A guard below heard you on the roof', 'warn', 2000)];
  }
  if (event.type === 'LawArrived') return [notice(`${context.townName(event.town)}: ${event.lawmen} lawmen are stepping on as the cars pass the platform. Hide or get off`, 'bad', 3500)];
  if (event.type === 'LawLeft') return [notice(`The law stepped off at ${context.townName(event.town)}: you're through. Next stop ${context.placeName(context.clockTo ?? 'end')}`, 'good', 3000)];
  if (event.type === 'LawSawYou') return [notice(`The law saw you out on the train in ${context.townName(event.town)}: get inside or get off`, 'bad', 2500)];
  if (event.type === 'CommitDeclined') return [notice('Not this one: ride out of range and back to be asked again (E still commits)', 'info', 2000)];
  if (event.type === 'Climbed' && event.end === 'hatch') return [
    notice(event.to === 'roof' ? 'Out through the hatch onto the roof' : 'Dropped in through the hatch: that was loud', event.to === 'roof' ? 'info' : 'warn', 1800),
  ];
  if (event.type === 'Climbed') return [
    notice(event.to === 'roof' ? 'On the roof: guards inside cannot see you. Space jumps the gaps, E at a ladder climbs down' : 'Climbed down', 'info', event.to === 'roof' ? 3000 : 1200),
  ];
  if (event.type === 'DistractionThrown') return [
    notice(`${event.heard ? `Rock thrown: ${event.heard} guard${event.heard === 1 ? '' : 's'} went to look` : 'Rock thrown: no guard heard it'}  ·  ${event.left} left`, event.heard ? 'good' : 'info', 2000),
  ];
  if (event.type === 'RoofLanded' && event.on === 'roof') return event.jumped ? [notice('Clean jump', 'good', 1200)] : [];
  if (event.type === 'RoofLanded') {
    const heard = context.roofFallAlert.enabled && context.roofFallAlert.landedCar ? '. The guards in this car heard you land' : '';
    return [notice(`${event.jumped ? 'Short jump' : 'Off the end of the roof'}: you dropped onto the ${event.on}${heard}${event.jumped ? '. Run (Shift) to clear the gap' : ''}`, 'warn', 2500)];
  }
  if (event.type === 'RoofSlipped') return [notice('Slipping! Push away from the edge to lean into the curve', 'bad', 1500)];
  if (event.type === 'RoofRecovered') return [notice('Caught your balance', 'good', 1200)];
  if (event.type === 'GuardClimbing' && event.to === 'roof') return [notice('A guard is climbing up to check the roof!', 'warn', 2500)];
  if (event.type === 'GuardSlipped') return [notice('A guard slipped on the curve!', 'good', 1500)];
  if (event.type === 'GuardJumped') return [notice(event.short ? 'A guard jumped after you and came down short!' : 'A guard jumped across after you!', event.short ? 'good' : 'warn', 1800)];
  if (event.type === 'LootLost') {
    const all = (event.cause === 'thrownOff' ? context.thrownOffLootShare : context.fellLootShare) >= 1;
    return [notice(`${event.cause === 'fell' ? 'You fell' : 'A guard threw you off'}: lost ${all ? 'all your loot: ' : ''}${[...context.lostOnThrow, context.itemName(event.item)].join(', ')}`, 'bad', 3000)];
  }
  return [];
}
