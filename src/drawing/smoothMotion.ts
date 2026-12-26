/**
 * Smooth movement on screens that do not refresh 60 times a second.
 *
 * The rules move things in steps of 1/60 s, but a 90 or 144 Hz screen shows
 * more pictures than that, so some would repeat and motion would judder. So the
 * picture is drawn partway between the step before and the present one, by the
 * fraction of a step the loop has left over (see loop/frameLoop.ts):
 *
 *        step before                    present step
 *             o- - - - - - - o - - - - - - - o
 *                            ^ drawn here when the fraction is a half
 *
 * The picture is therefore at most one step (17 ms) behind the game.
 *
 * Before each step src/main.ts has this module remember where the moving things
 * are, and for each picture asks it for copies of the game and effects with the
 * blended positions. Flying bones have no place of their own, only the time they
 * have left, so that is what is remembered and blended for them. It only ever
 * reads the game and effects themselves.
 *
 * Things are told apart by their own objects, which the rules and effects move
 * in place from step to step. So a new thing (or a whole new run) has nothing
 * remembered and is drawn where it is, and a thing that is gone is not drawn.
 *
 * The world (hero, demons, shots, gates, time) and the particles (with the flying
 * bones) are held separately, because on the game over screen only those go on
 * moving.
 */
import type { GameState } from '../rules/game';
import type { BoneFlight, Effects, Particle } from './effects';

/** Where a thing was before the latest step. Reused from step to step. */
interface Position {
  x: number;
  distance: number;
  /** Height above the floor; only particles have one. */
  up: number;
}

/** How far between the two steps one group of things is being drawn. */
interface Blend {
  /** False while no steps are moving the group: the fraction then stays put. */
  isMoving: boolean;
  /** 0 (as before the latest step) to 1 (as now). */
  fraction: number;
}

/** What is remembered between steps and pictures. Changed in place. */
export interface MotionMemory {
  /** Weak, so that things which are gone are forgotten by themselves. */
  positions: WeakMap<object, Position>;
  /** The game time before the latest step, by run. */
  times: WeakMap<GameState, number>;
  /** The seconds each flying bone had left before the latest step. */
  flightSeconds: WeakMap<BoneFlight, number>;
  world: Blend;
  particles: Blend;
}

/** What to draw: the game and effects, with moving things at blended places. */
export interface Picture {
  game: GameState;
  effects: Effects;
}

/** Nothing remembered yet. Called once by src/main.ts. */
export function createMotionMemory(): MotionMemory {
  return {
    positions: new WeakMap(),
    times: new WeakMap(),
    flightSeconds: new WeakMap(),
    world: { isMoving: false, fraction: 0 },
    particles: { isMoving: false, fraction: 0 },
  };
}

/** Notes one thing's position, writing over its last one to make no garbage. */
function remember(memory: MotionMemory, thing: object, x: number, distance: number, up = 0): void {
  const position = memory.positions.get(thing);

  if (position) {
    position.x = x;
    position.distance = distance;
    position.up = up;
  } else {
    memory.positions.set(thing, { x, distance, up });
  }
}

/** Call just before each rules step (`advanceGame`). */
export function rememberWorld(memory: MotionMemory, game: Readonly<GameState>): void {
  memory.world.isMoving = true;
  memory.times.set(game, game.elapsedSeconds);
  remember(memory, game.hero, game.hero.x, 0);

  for (const demon of game.demons) {
    remember(memory, demon, demon.x, demon.distance);
  }
  for (const shot of game.shots) {
    remember(memory, shot, shot.x, shot.distance);
  }
  for (const shot of game.enemyShots) {
    remember(memory, shot, shot.x, shot.distance);
  }
  for (const pair of game.gates) {
    remember(memory, pair, 0, pair.distance);
  }
}

/**
 * Call just before each step of the effects (`updateEffects`), as
 * `stepEffects` in effectsStep.ts does.
 */
export function rememberParticles(memory: MotionMemory, effects: Readonly<Effects>): void {
  memory.particles.isMoving = true;

  for (const particle of effects.particles) {
    remember(memory, particle, particle.x, particle.distance, particle.up);
  }
  for (const flight of effects.boneFlights) {
    memory.flightSeconds.set(flight, flight.secondsLeft);
  }
}

/**
 * Call for a step in which the rules do not run (title, pause, game over), so
 * that the world stands exactly as last drawn instead of sliding to and fro as
 * the loop's fraction goes round. It moves again from the next `rememberWorld`.
 */
export function holdWorld(memory: MotionMemory): void {
  memory.world.isMoving = false;
}

/** As `holdWorld`, for a step in which the effects do not age. */
export function holdParticles(memory: MotionMemory): void {
  memory.particles.isMoving = false;
}

/** The number `fraction` of the way from `before` to `now`. */
function between(before: number, now: number, fraction: number): number {
  return before + (now - before) * fraction;
}

/**
 * A demon or shot at its blended place: a copy, or the thing itself if it is new
 * or has not moved, which spares making a copy.
 */
function blendOnFloor<Thing extends { x: number; distance: number }>(
  memory: MotionMemory,
  thing: Thing,
  fraction: number,
): Thing {
  const before = memory.positions.get(thing);
  if (!before || (before.x === thing.x && before.distance === thing.distance)) {
    return thing;
  }

  return {
    ...thing,
    x: between(before.x, thing.x, fraction),
    distance: between(before.distance, thing.distance, fraction),
  };
}

/** As `blendOnFloor`, for a particle, which flies across and up. */
function blendParticle(memory: MotionMemory, particle: Particle, fraction: number): Particle {
  const before = memory.positions.get(particle);
  if (!before) {
    return particle;
  }

  return {
    ...particle,
    x: between(before.x, particle.x, fraction),
    up: between(before.up, particle.up, fraction),
  };
}

/** A flying bone partway along, which its seconds left decide. */
function blendFlight(memory: MotionMemory, flight: BoneFlight, fraction: number): BoneFlight {
  const before = memory.flightSeconds.get(flight);
  if (before === undefined) {
    return flight;
  }

  return { ...flight, secondsLeft: between(before, flight.secondsLeft, fraction) };
}

/** The game with its moving things at their blended places. */
function blendWorld(memory: MotionMemory, game: GameState): GameState {
  const { fraction } = memory.world;
  const timeBefore = memory.times.get(game) ?? game.elapsedSeconds;
  const heroBefore = memory.positions.get(game.hero)?.x ?? game.hero.x;

  return {
    ...game,
    // Drives the scrolling floor and the walking and running motions.
    elapsedSeconds: between(timeBefore, game.elapsedSeconds, fraction),
    hero: { ...game.hero, x: between(heroBefore, game.hero.x, fraction) },
    demons: game.demons.map((demon) => blendOnFloor(memory, demon, fraction)),
    shots: game.shots.map((shot) => blendOnFloor(memory, shot, fraction)),
    enemyShots: game.enemyShots.map((shot) => blendOnFloor(memory, shot, fraction)),
    gates: game.gates.map((pair) => {
      const before = memory.positions.get(pair);
      return before
        ? { ...pair, distance: between(before.distance, pair.distance, fraction) }
        : pair;
    }),
  };
}

/**
 * What to draw now. `fraction` is how much of a step the loop has left over; a
 * group that is being held keeps the one it was last drawn with. Called by
 * src/main.ts for every picture, and what it returns is only for drawing.
 */
export function blendPicture(
  memory: MotionMemory,
  game: GameState,
  effects: Effects,
  fraction: number,
): Picture {
  for (const blend of [memory.world, memory.particles]) {
    if (blend.isMoving) {
      blend.fraction = fraction;
    }
  }

  return {
    game: blendWorld(memory, game),
    effects: {
      ...effects,
      particles: effects.particles.map((particle) =>
        blendParticle(memory, particle, memory.particles.fraction),
      ),
      boneFlights: effects.boneFlights.map((flight) =>
        blendFlight(memory, flight, memory.particles.fraction),
      ),
    },
  };
}
