/**
 * What every demon is made of: the types, and the walk that more than one of
 * them uses. Each demon has a file of its own beside this one, and
 * `../demons.ts` lists them. Demon files import from here (and from world.ts),
 * never from the list, so that the files do not import each other in a circle.
 *
 * A hook that needs to remember something about a demon (the state of a shield,
 * a time to fire next) adds an optional field to `Demon`, as weapons do to
 * `Shot`.
 */
import type { EnemyShot } from '../enemyShots';
import type { RandomSource } from '../random';
import { HERO_MAX_X, TIME_TOLERANCE_SECONDS, clamp } from '../world';

/** The name of a demon in `DEMONS`. */
export type DemonKind =
  | 'grunt'
  | 'runner'
  | 'brute'
  | 'shieldBearer'
  | 'splitter'
  | 'splitling'
  | 'spitter'
  | 'summoner'
  | BossKind;

/** The name of a boss, which is a demon too: see `DemonType.boss`. */
export type BossKind = 'bonecaller' | 'bulwark' | 'ossuaryKing';

/** What a boss remembers from step to step (see bossShared.ts). */
export interface BossState {
  /** Time since it stopped to fight; absent while it is still walking in. */
  stoodSeconds?: number;
  /** Where the shots of the attack being wound up will fly: the x of each. */
  markedLanes?: number[];
  /** Attacks made so far. */
  attacks: number;
  /** Time until it next calls helpers, for one that does so on a clock. */
  secondsToCall?: number;
  /** True once a boss that calls helpers only once has done so. */
  hasCalled?: boolean;
  /** Time until a broken shield grows back. */
  secondsToRegrow?: number;
}

/** One demon in the corridor. */
export interface Demon {
  /** Unique within a run, so shots and effects can tell demons apart. */
  id: number;
  kind: DemonKind;
  x: number;
  /** The x it walks around; `x` differs from it only for demons that weave. */
  laneX: number;
  distance: number;
  health: number;
  fullHealth: number;
  /** Offsets this demon's motion, so that neighbours do not move as one. */
  phase: number;
  /** What is left of a shield. Absent until it is first hit, so still whole. */
  shieldHealth?: number;
  /**
   * Time until a demon that stands and acts (spitter, summoner) acts next.
   * Present only while it is standing: see `walkToStand`.
   */
  secondsToNext?: number;
  /** How many times such a demon has acted; after the last it walks on. */
  timesActed?: number;
  /** Only bosses have it, from their first step. */
  boss?: BossState;
}

/**
 * A demon that is about to enter the corridor. game.ts gives it an id and makes
 * it a `Demon`, walking down the lane at `x` with `health` as its full health.
 */
export interface NewDemon {
  kind: DemonKind;
  x: number;
  distance: number;
  health: number;
  phase: number;
}

/**
 * The numbers for what demons do that one run may have different from another.
 * A run gets them in its `RunSetup` (see ../runSetup.ts), and game.ts hands them
 * to the demons and to hits.ts every step, so no demon keeps any of them between
 * runs.
 */
export interface DemonTraits {
  /** How many splitlings a killed splitter leaves behind. */
  splitlingCount: number;
  /** How many grunts a summoner calls at a time. */
  gruntsPerCall: number;
  /** The share of the Ossuary King's health below which his frenzy starts. */
  kingFrenzyFromShare: number;
  /** World units a second the Ossuary King creeps forward while in his frenzy. */
  kingCreepSpeed: number;
  /** How far a grunt swings either side of its lane; 0 for one that walks straight. */
  gruntWeaveWidth: number;
  /** Multiplies the speed a grunt walks at. */
  gruntSpeedFactor: number;
  /** Multiplies the health a grunt enters with, however it comes. */
  gruntHealthFactor: number;
  /** Multiplies the health a splitter enters with, and so its splitlings' too. */
  splitterHealthFactor: number;
  /** Multiplies the health a summoner enters with, and so its grunts' too. */
  summonerHealthFactor: number;
  /**
   * The damage a shield bearer's breaking shield does to the demons around it,
   * as a part of that shield's whole strength; 0 for a shield that just breaks.
   */
  shardShare: number;
  /** How far across the shards reach, as a burst's radius (see `caughtInEllipse`). */
  shardRadius: number;
}

/**
 * The traits of the standard run setup (see ../runSetup.ts). Demons and drawing
 * never read these directly: both go by the run's own `setup.demonTraits`.
 */
export const STANDARD_DEMON_TRAITS: Readonly<DemonTraits> = {
  splitlingCount: 3,
  gruntsPerCall: 2,
  kingFrenzyFromShare: 0.3,
  kingCreepSpeed: 0.2,
  gruntWeaveWidth: 0,
  gruntSpeedFactor: 1,
  gruntHealthFactor: 1,
  splitterHealthFactor: 1,
  summonerHealthFactor: 1,
  shardShare: 0,
  shardRadius: 0,
};

/** What a demon can go by during one step. */
export interface DemonMoment {
  /** Game time since the run began, this step included. */
  elapsedSeconds: number;
  /** The length of this step. */
  secondsPassed: number;
  /** Where the hero stands, after moving this step. */
  heroX: number;
  /** Chance for bosses alone, apart from that of waves and gates. */
  random: RandomSource;
  /** The run's own numbers for what demons do. */
  traits: Readonly<DemonTraits>;
}

/**
 * What a demon adds to the corridor when it acts. Both start moving in the step
 * after this one.
 */
export interface DemonAction {
  demons?: NewDemon[];
  shots?: EnemyShot[];
}

/** Everything that makes one kind of demon what it is. */
export interface DemonType {
  /** Half its width, in world units. */
  radius: number;
  /** Health in the first wave; later waves scale it up. */
  health: number;
  /** World units a second towards the hero. */
  speed: number;
  /** Damage to the player if it reaches the hero's line. */
  hurt: number;
  /**
   * The bones killing it gives, a whole number. game.ts adds them to the run's
   * `bones` for every kill; one that gets through or is scattered gives none.
   */
  bones: number;
  /**
   * Only a boss has this. No wave starts while one lives (see bosses.ts), and
   * the hero cannot survive the final one getting through.
   */
  boss?: { name: string; isFinal: boolean };
  /**
   * Moves a demon on by one step, changing its `distance` and `x` in place.
   * `this` is the kind's own entry, so that a walk shared between kinds can use
   * the speed of whichever it is moving. Asked every step by demons.ts.
   */
  walk: (this: Readonly<DemonType>, demon: Demon, moment: Readonly<DemonMoment>) => void;
  /**
   * How much of a hit's damage gets through, for example past a shield. It may
   * change the demon's own state. All of it gets through if absent. Asked by
   * hits.ts for every hit.
   */
  takeHit?: (demon: Demon, damage: number) => number;
  /**
   * True while the demon stops every shot that strikes it in its path, whatever
   * pierce the shot has. Asked by hits.ts before the hit is applied, so the hit
   * that breaks a shield is still stopped by it.
   */
  stopsShots?: (demon: Readonly<Demon>) => boolean;
  /**
   * How long before it acts the demon shows that it is about to, for one that
   * stands and acts. Drawing goes by it.
   */
  windUpSeconds?: number;
  /**
   * The share of a knockback the demon ignores, from 0 (none, the default) to 1
   * (all of it). Used by hits.ts.
   */
  pushResistance?: number;
  /**
   * What the demon adds to the corridor in a step, such as a shot or a helper.
   * Asked by demons.ts every step it is alive and has not reached the hero,
   * after it has walked. What it adds stays, even if it is killed in that step.
   */
  act?: (demon: Demon, moment: Readonly<DemonMoment>) => DemonAction;
  /**
   * The demons left behind when this one is killed. Asked once, as it is removed
   * from the corridor dead; not when it reaches the hero, nor if it is killed
   * just as it does. It is given the run's `traits`, which may say how many.
   */
  spawnsOnDeath?: (demon: Readonly<Demon>, traits: Readonly<DemonTraits>) => NewDemon[];
}

/** Walks straight down its lane. The `walk` of most demons. */
export function walkStraight(
  this: Readonly<DemonType>,
  demon: Demon,
  moment: Readonly<DemonMoment>,
): void {
  demon.distance -= this.speed * moment.secondsPassed;
  demon.x = demon.laneX;
}

/** How quickly a weaving demon swings from side to side. */
const WEAVE_RADIANS_PER_SECOND = 3;

/**
 * Swings a demon `width` either side of its lane, staying clear of the walls.
 * Called after its walk has moved it on, by the runner and, in a run that says
 * so, the grunt. With no width the demon is left exactly where its walk put it.
 */
export function swayAroundLane(
  demon: Demon,
  moment: Readonly<DemonMoment>,
  width: number,
): void {
  if (width === 0) {
    return;
  }

  const swing = Math.sin(moment.elapsedSeconds * WEAVE_RADIANS_PER_SECOND + demon.phase);
  demon.x = clamp(demon.laneX + swing * width, -HERO_MAX_X, HERO_MAX_X);
}

/**
 * The `phase` of a grunt that another demon calls, in plain sight, `index` being
 * its place in the call. Where the run's grunts weave, it begins its swing in the
 * middle of its lane, as it would otherwise jump aside at once; every other one
 * sets off the other way. Where they walk straight it is `standard`, whatever the
 * caller gives them. Used by the summoner and the Bonecaller.
 */
export function phaseOfCalledGrunt(
  moment: Readonly<DemonMoment>,
  index: number,
  standard: number,
): number {
  if (moment.traits.gruntWeaveWidth === 0) {
    return standard;
  }

  const fullTurn = Math.PI * 2;
  const turned = (moment.elapsedSeconds * WEAVE_RADIANS_PER_SECOND) % fullTurn;

  return fullTurn - turned + index * Math.PI;
}

/** How a demon that stops at a distance behaves, such as a spitter. */
export interface StandingPlan {
  /** Where it stops. */
  stopDistance: number;
  /** From stopping to the first action; it shows for this long before each. */
  windUpSeconds: number;
  /** From one action to the next. */
  secondsBetween: number;
  /** After this many actions it walks on, so that none stays for ever. */
  times: number;
}

/**
 * The `walk` of a demon that stops, acts a number of times and walks on. On
 * arriving it starts the clock that `isTimeToAct` runs down, counting the part
 * of the step spent walking, so that the step length makes no difference.
 *
 *   walking --> standing: [wind-up] act ....... [wind-up] act ... --> walking
 *                          windUp       secondsBetween
 */
export function walkToStand(plan: Readonly<StandingPlan>): DemonType['walk'] {
  return function (this: Readonly<DemonType>, demon, moment) {
    if ((demon.timesActed ?? 0) >= plan.times) {
      walkStraight.call(this, demon, moment);
      return;
    }

    const toGo = demon.distance - plan.stopDistance;
    demon.x = demon.laneX;
    if (toGo > this.speed * moment.secondsPassed) {
      demon.distance -= this.speed * moment.secondsPassed;
      return;
    }

    // `isTimeToAct` takes the whole step off, so the walking part is added here.
    demon.secondsToNext ??= plan.windUpSeconds + Math.max(0, toGo) / this.speed;
    // A demon already nearer than where it stops is not moved back.
    demon.distance = Math.min(demon.distance, plan.stopDistance);
  };
}

/**
 * Runs a standing demon's clock on by a step and says whether it acts now. What
 * is left over is carried to the next wait, as for the hero's weapon, so the
 * times do not drift. Called from a demon's `act`, after its `walkToStand`.
 */
export function isTimeToAct(
  demon: Demon,
  moment: Readonly<DemonMoment>,
  plan: Readonly<StandingPlan>,
): boolean {
  if (demon.secondsToNext === undefined) {
    return false;
  }

  demon.secondsToNext -= moment.secondsPassed;
  if (demon.secondsToNext > TIME_TOLERANCE_SECONDS) {
    return false;
  }

  demon.timesActed = (demon.timesActed ?? 0) + 1;
  if (demon.timesActed >= plan.times) {
    delete demon.secondsToNext;
  } else {
    demon.secondsToNext += plan.secondsBetween;
  }
  return true;
}
