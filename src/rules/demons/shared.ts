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

/** The name of a demon in `DEMONS`. */
export type DemonKind = 'grunt' | 'runner' | 'brute';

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

/** What a demon can go by during one step. */
export interface DemonMoment {
  /** Game time since the run began, this step included. */
  elapsedSeconds: number;
  /** The length of this step. */
  secondsPassed: number;
  /** Where the hero stands, after moving this step. */
  heroX: number;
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
   * just as it does.
   */
  spawnsOnDeath?: (demon: Readonly<Demon>) => NewDemon[];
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
