/**
 * Demons are data (their numbers) plus a small behaviour function (how they
 * move from side to side). A new kind of demon is a new entry in `DEMONS`;
 * waves.ts decides when it appears and drawing/demons.ts how it looks.
 */
import type { DemonLocation, GameEvent } from './events';
import { HERO_MAX_X, clamp } from './world';

/** How far a runner swings either side of its lane, and how quickly. */
const WEAVE_WIDTH = 0.22;
const WEAVE_RADIANS_PER_SECOND = 3;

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
  /** Where across the corridor the demon is at a moment in the run. */
  sidewaysPosition: (demon: Readonly<Demon>, elapsedSeconds: number) => number;
}

/** Walks straight down its lane. */
function keepToLane(demon: Readonly<Demon>): number {
  return demon.laneX;
}

/** Swings from side to side around its lane, staying clear of the walls. */
function weave(demon: Readonly<Demon>, elapsedSeconds: number): number {
  const swing = Math.sin(elapsedSeconds * WEAVE_RADIANS_PER_SECOND + demon.phase);

  return clamp(demon.laneX + swing * WEAVE_WIDTH, -HERO_MAX_X, HERO_MAX_X);
}

/** Every demon in the game, by name. */
export const DEMONS = {
  grunt: { radius: 0.13, health: 12, speed: 4.6, hurt: 8, sidewaysPosition: keepToLane },
  runner: { radius: 0.11, health: 8, speed: 8, hurt: 8, sidewaysPosition: weave },
  brute: { radius: 0.25, health: 90, speed: 3.1, hurt: 25, sidewaysPosition: keepToLane },
} satisfies Record<string, DemonType>;

/** The name of a demon in `DEMONS`. */
export type DemonKind = keyof typeof DEMONS;

/** The part of a demon that events carry, copied so later movement cannot change it. */
export function locationOf(demon: Readonly<Demon>): DemonLocation {
  return { demonId: demon.id, kind: demon.kind, x: demon.x, distance: demon.distance };
}

/** Walks every demon one step towards the hero. Called by game.ts. */
export function moveDemons(
  demons: readonly Demon[],
  elapsedSeconds: number,
  secondsPassed: number,
): void {
  for (const demon of demons) {
    const type = DEMONS[demon.kind];

    demon.distance -= type.speed * secondsPassed;
    demon.x = type.sidewaysPosition(demon, elapsedSeconds);
  }
}

/**
 * Takes out the demons that are finished with: the dead, and those that have
 * reached the hero's line, which are reported. Returns the ones still walking.
 * Called by game.ts after shots have had their chance to kill.
 */
export function removeFinishedDemons(demons: readonly Demon[], events: GameEvent[]): Demon[] {
  return demons.filter((demon) => {
    if (demon.health <= 0) {
      return false;
    }
    if (demon.distance > 0) {
      return true;
    }

    events.push({ type: 'demonReachedHero', hurt: DEMONS[demon.kind].hurt, ...locationOf(demon) });
    return false;
  });
}
