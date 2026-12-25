/** The bits thrown out by hits and kills (made and moved by particleBursts.ts). */
import type { Particle } from './particleBursts';
import { project, type View } from './projection';
import type { Point } from './shapes';

/** The corners of a particle `size` pixels across, turned to `angle`, at (0, 0). */
function cornersOf({ shape }: Particle, size: number, angle: number): Point[] {
  const along = { x: Math.cos(angle) * size, y: Math.sin(angle) * size };
  /** A corner, `ahead` along the particle and `aside` across it. */
  const at = (ahead: number, aside: number): Point => ({
    x: along.x * ahead - along.y * aside,
    y: along.y * ahead + along.x * aside,
  });

  switch (shape) {
    case 'shard':
      return [at(1.2, 0), at(0, 0.42), at(-1.2, 0), at(0, -0.42)];
    case 'splinter':
      return [at(1.1, 0.1), at(-0.6, 0.75), at(-0.2, 0), at(-0.8, -0.55)];
    case 'spark':
      return [at(0.8, 0), at(-1.6, 0.28), at(-1.6, -0.28)];
    case 'glob':
      return [at(0.7, 0), at(0.35, 0.65), at(-0.35, 0.65), at(-0.7, 0), at(-0.35, -0.65), at(0.35, -0.65)];
  }
}

/** Below this many pixels across a shape cannot be made out, so a square does. */
const SHAPED_FROM = 5;

/**
 * Draws every particle, never smaller than two and a half pixels so far ones
 * still show. Squares are much the quickest to fill, so only particles large
 * enough to show a shape are given one. `calm` keeps them from turning.
 */
export function drawParticles(
  context: CanvasRenderingContext2D,
  view: View,
  particles: readonly Particle[],
  calm: boolean,
): void {
  for (const particle of particles) {
    const centre = project(view, particle.x, particle.distance, particle.up);
    const size = Math.max(2.5, particle.size * view.halfWidth * centre.scale);

    context.fillStyle = particle.colour;
    if (size < SHAPED_FROM) {
      context.fillRect(centre.x - size / 2, centre.y - size / 2, size, size);
      continue;
    }
    // A spark points the way it is flying; the rest tumble.
    const angle =
      particle.shape === 'spark'
        ? Math.atan2(-particle.velocityUp, particle.velocityX)
        : (calm ? 0 : particle.spin * particle.secondsLeft * 6) + particle.spin;

    context.beginPath();
    for (const corner of cornersOf(particle, size, angle)) {
      context.lineTo(centre.x + corner.x, centre.y + corner.y);
    }
    context.fill();
  }
}
