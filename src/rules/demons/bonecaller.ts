/**
 * The Bonecaller, a mid-run boss: sways from side to side, calls grunts and
 * spits down whatever lane it is in. It asks the player to follow it, and to
 * choose between it and its grunts.
 */
import { DEMON_MAX_X, TIME_TOLERANCE_SECONDS, clamp } from '../world';
import { attack, bossStateOf, isFighting, walkAsBoss, type AttackPattern } from './bossShared';
import { GRUNT } from './grunt';
import {
  phaseOfCalledGrunt,
  type Demon,
  type DemonMoment,
  type DemonType,
  type NewDemon,
} from './shared';

export const BONECALLER_HEALTH = 1000;
/** How far either side of the middle it sways, and how long a sway takes. */
export const SWAY_WIDTH = 0.5;
export const SWAY_SECONDS = 7;
export const SECONDS_BETWEEN_CALLS = 5;
const FIRST_CALL_SECONDS = 2;
/** Sideways gap between the grunts of a call. */
const CALL_SPACING = 0.35;

/** One shot down its own lane, wherever it is as it lets go. */
const SPITTING: AttackPattern = {
  secondsBetween: () => 3.2,
  windUpSeconds: 0.7,
  chooseLanes: (demon) => [demon.x],
};

/** Walks in as every boss does, and sways about its lane once it has arrived. */
function sway(this: Readonly<DemonType>, demon: Demon, moment: Readonly<DemonMoment>): void {
  walkAsBoss.call(this, demon, moment);

  const stood = demon.boss?.stoodSeconds ?? 0;
  demon.x = demon.laneX + Math.sin((stood / SWAY_SECONDS) * Math.PI * 2) * SWAY_WIDTH;
}

/** Three grunts in a row just ahead of it, each a grunt of the same wave. */
function callGrunts(demon: Readonly<Demon>, moment: Readonly<DemonMoment>): NewDemon[] {
  return [-CALL_SPACING, 0, CALL_SPACING].map((aside, index) => ({
    kind: 'grunt',
    x: clamp(demon.x + aside, -DEMON_MAX_X, DEMON_MAX_X),
    distance: demon.distance - 1,
    health: (demon.fullHealth * GRUNT.health) / BONECALLER_HEALTH,
    phase: phaseOfCalledGrunt(moment, index, demon.phase + index * 2),
  }));
}

/** Runs the calling clock and the spitting one. */
function act(demon: Demon, moment: Readonly<DemonMoment>) {
  if (!isFighting(demon)) {
    return {};
  }

  const boss = bossStateOf(demon);
  boss.secondsToCall = (boss.secondsToCall ?? FIRST_CALL_SECONDS) - moment.secondsPassed;
  const isCalling = boss.secondsToCall <= TIME_TOLERANCE_SECONDS;
  if (isCalling) {
    boss.secondsToCall += SECONDS_BETWEEN_CALLS;
  }

  const shots = attack(demon, moment, SPITTING);
  // The mark follows the sway, so that it shows where the spit will really go.
  if (boss.markedLanes) {
    boss.markedLanes = [demon.x];
  }
  return { shots, demons: isCalling ? callGrunts(demon, moment) : [] };
}

export const BONECALLER: DemonType = {
  radius: 0.3,
  health: BONECALLER_HEALTH,
  speed: 4,
  hurt: 45,
  bones: 30,
  boss: { name: 'The Bonecaller', isFinal: false },
  pushResistance: 1,
  windUpSeconds: SPITTING.windUpSeconds,
  walk: sway,
  act,
};
