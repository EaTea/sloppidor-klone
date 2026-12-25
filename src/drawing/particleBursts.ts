/**
 * The bits thrown out by hits and kills: making them and moving them on. Pure.
 * effects.ts decides when; particles.ts draws them.
 */
import type { RandomSource } from '../rules/random';

/**
 * No more particles than this at once. It bounds the cost of a busy frame, shaped
 * bits being dearer than squares, and keeps the lanes in sight in late waves.
 */
export const MAX_PARTICLES = 150;

/** Height above the floor that bursts start from, and their downward pull. */
const BURST_HEIGHT = 0.15;
const GRAVITY = 3.5;

/**
 * A shard is a sliver of bone, a splinter a jagged chip, a spark a streak along
 * its flight and a glob a round drop.
 */
export type ParticleShape = 'shard' | 'splinter' | 'spark' | 'glob';

/** A small thing thrown out by a hit or a kill. All lengths are world units. */
export interface Particle {
  x: number;
  distance: number;
  /** Height above the floor. */
  up: number;
  velocityX: number;
  velocityUp: number;
  size: number;
  secondsLeft: number;
  colour: string;
  shape: ParticleShape;
  /** Turns it takes each second, either way. */
  spin: number;
}

/** A number somewhere from `lowest` to `highest`. */
export function between(random: RandomSource, lowest: number, highest: number): number {
  return lowest + random() * (highest - lowest);
}

/**
 * Adds up to `count` particles at a spot in the corridor to `particles`, never
 * past the cap. `force` is how much bigger and faster than usual they are.
 */
export function burst(
  particles: Particle[],
  random: RandomSource,
  at: Readonly<{ x: number; distance: number }>,
  count: number,
  { shape, colour }: Readonly<{ shape: ParticleShape; colour: string }>,
  force = 1,
): void {
  for (let made = 0; made < count && particles.length < MAX_PARTICLES; made += 1) {
    particles.push({
      x: at.x,
      distance: at.distance,
      up: BURST_HEIGHT,
      velocityX: between(random, -1.1, 1.1) * force,
      velocityUp: between(random, 0.25, 1.7) * force,
      size: between(random, 0.018, 0.042) * force,
      secondsLeft: between(random, 0.25, 0.55),
      colour,
      shape,
      spin: between(random, -3, 3),
    });
  }
}

/** Moves every particle on and returns those still in the air. */
export function moveParticles(particles: Particle[], secondsPassed: number): Particle[] {
  for (const particle of particles) {
    particle.secondsLeft -= secondsPassed;
    particle.velocityUp -= GRAVITY * secondsPassed;
    particle.x += particle.velocityX * secondsPassed;
    particle.up += particle.velocityUp * secondsPassed;
  }

  return particles.filter((particle) => particle.secondsLeft > 0);
}
