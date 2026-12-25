/**
 * What the three bosses have in common: how they arrive and lose patience, how
 * their attacks are wound up and fired, and the rows of shots two of them use.
 * Each boss's own file says what it does; bosses.ts says when it comes.
 *
 *   walk in --> stand at STOP and fight ------- 45 s ------> walk on to the hero
 *                 |                                           (no more attacks)
 *                 |   [......... between ........][windUp] fire
 *                 |                                ^ lanes marked here
 *
 * The lanes of an attack are chosen as its wind-up starts and marked on the
 * floor until it fires, so that there is always time to get out of the way.
 */
import type { EnemyShot } from '../enemyShots';
import { HERO_HALF_WIDTH } from '../enemyShots';
import type { RandomSource } from '../random';
import { HERO_MAX_X, TIME_TOLERANCE_SECONDS, clamp } from '../world';
import { walkStraight, type BossState, type Demon, type DemonMoment, type DemonType } from './shared';

/** Where every boss stops: within reach of every weapon. */
export const BOSS_STOP_DISTANCE = 15;
/** How long a boss fights before it walks on. */
export const BOSS_PATIENCE_SECONDS = 45;
/** From stopping to the first attack, on top of its wind-up. */
const FIRST_ATTACK_DELAY_SECONDS = 0.5;

/** What every boss shot is like. */
export const BOSS_SHOT = { speed: 11, hurt: 10, radius: 0.06 };

/** The clear width of the gap in a row of shots, from the edge of one to the next. */
export const ROW_GAP_WIDTH = 0.5;
/** The gap is never centred farther from the hero than this. */
export const ROW_GAP_REACH = 1;
/** Nor, where the corridor allows, nearer than this, so that it has to be found. */
const ROW_GAP_LEAST_MOVE = 0.35;
/** Between the shots of a row: just too close together for the hero to pass. */
const ROW_SPACING = 2 * (BOSS_SHOT.radius + HERO_HALF_WIDTH) - 0.001;

/** The boss's memory, made on first use. */
export function bossStateOf(demon: Demon): BossState {
  demon.boss ??= { attacks: 0 };
  return demon.boss;
}

/** True while a boss stands and fights: arrived, and not yet out of patience. */
export function isFighting(demon: Readonly<Demon>): boolean {
  const stood = demon.boss?.stoodSeconds;

  return stood !== undefined && stood < BOSS_PATIENCE_SECONDS - TIME_TOLERANCE_SECONDS;
}

/**
 * The `walk` of a boss: in to where it stops, a long stand, then on to the hero.
 * The part of the step left over on arrival counts towards the stand, so that
 * the step length makes no difference.
 */
export function walkAsBoss(
  this: Readonly<DemonType>,
  demon: Demon,
  moment: Readonly<DemonMoment>,
): void {
  const boss = bossStateOf(demon);
  demon.x = demon.laneX;

  if (boss.stoodSeconds === undefined) {
    const toGo = demon.distance - BOSS_STOP_DISTANCE;
    if (toGo > this.speed * moment.secondsPassed) {
      demon.distance -= this.speed * moment.secondsPassed;
      return;
    }
    boss.stoodSeconds = moment.secondsPassed - Math.max(0, toGo) / this.speed;
    demon.distance = Math.min(demon.distance, BOSS_STOP_DISTANCE);
    return;
  }

  boss.stoodSeconds += moment.secondsPassed;
  if (!isFighting(demon)) {
    // Its attacks end here, a wind-up under way included.
    delete demon.secondsToNext;
    delete boss.markedLanes;
    walkStraight.call(this, demon, moment);
  }
}

/** One boss's way of attacking, which may change as it weakens. */
export interface AttackPattern {
  /** From one attack to the next; asked as each is fired. */
  secondsBetween: (demon: Readonly<Demon>, moment: Readonly<DemonMoment>) => number;
  windUpSeconds: number;
  /** The x of each shot of the next attack; asked as its wind-up starts. */
  chooseLanes: (demon: Readonly<Demon>, moment: Readonly<DemonMoment>) => number[];
}

/**
 * Runs a fighting boss's attack clock on by a step, marking the lanes as the
 * wind-up starts, and returns the shots fired now, usually none. What is left of
 * the clock is carried over, so the times do not drift.
 */
export function attack(
  demon: Demon,
  moment: Readonly<DemonMoment>,
  pattern: Readonly<AttackPattern>,
): EnemyShot[] {
  if (!isFighting(demon)) {
    return [];
  }

  const boss = bossStateOf(demon);
  demon.secondsToNext ??= pattern.windUpSeconds + FIRST_ATTACK_DELAY_SECONDS;
  demon.secondsToNext -= moment.secondsPassed;
  if (demon.secondsToNext <= pattern.windUpSeconds + TIME_TOLERANCE_SECONDS) {
    boss.markedLanes ??= pattern.chooseLanes(demon, moment);
  }
  if (demon.secondsToNext > TIME_TOLERANCE_SECONDS) {
    return [];
  }

  const shots = (boss.markedLanes ?? []).map((x) => ({ x, distance: demon.distance, ...BOSS_SHOT }));
  delete boss.markedLanes;
  boss.attacks += 1;
  demon.secondsToNext += pattern.secondsBetween(demon, moment);
  return shots;
}

/**
 * The lanes of a row of shots across the corridor with one gap in it, placed
 * somewhere the hero can walk to in good time.
 *
 *     |o  o  o  o  [     gap     ]  o  o|
 *                   <-ROW_GAP_WIDTH->
 */
export function rowWithGap(heroX: number, random: RandomSource): number[] {
  const farthestCentre = HERO_MAX_X - ROW_GAP_WIDTH / 2;
  const move = ROW_GAP_LEAST_MOVE + random() * (ROW_GAP_REACH - ROW_GAP_LEAST_MOVE);
  const side = random() < 0.5 ? -1 : 1;
  // Towards the other side if this one would be cut short by the wall.
  const wanted = Math.abs(heroX + side * move) > farthestCentre ? heroX - side * move : heroX + side * move;
  const centre = clamp(wanted, -farthestCentre, farthestCentre);

  const lanes: number[] = [];
  for (const outwards of [-1, 1]) {
    let x = centre + outwards * (ROW_GAP_WIDTH / 2 + BOSS_SHOT.radius);
    // Until the shot would not touch a hero standing against the wall.
    while (outwards * x - BOSS_SHOT.radius - HERO_HALF_WIDTH < HERO_MAX_X) {
      lanes.push(x);
      x += outwards * ROW_SPACING;
    }
  }
  return lanes.sort((first, second) => first - second);
}
