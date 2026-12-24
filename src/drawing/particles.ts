/** The squares thrown out by hits and kills (made and moved by effects.ts). */
import type { Particle } from './effects';
import { project, type View } from './projection';

/** Draws every particle, never smaller than two pixels so far ones still show. */
export function drawParticles(
  context: CanvasRenderingContext2D,
  view: View,
  particles: readonly Particle[],
): void {
  for (const particle of particles) {
    const point = project(view, particle.x, particle.distance, particle.up);
    const size = Math.max(2, particle.size * view.halfWidth * point.scale);

    context.fillStyle = particle.colour;
    context.fillRect(point.x - size / 2, point.y - size / 2, size, size);
  }
}
