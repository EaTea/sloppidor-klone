/**
 * Demons seen from the front: a hooded silhouette with horns, arms, glowing
 * eyes and teeth. Pale all over for a moment when hit.
 */
import { DEMONS, type Demon, type DemonKind } from '../rules/demons';
import { BONE, INK, TEAL } from './colours';
import { project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** What tells the kinds apart, besides their size (which is in the rules). */
interface DemonLook {
  /** Height of the body, in radii. */
  tall: number;
  eyeColour: string;
}

const LOOKS: Record<DemonKind, DemonLook> = {
  grunt: { tall: 1.9, eyeColour: '#ffd34d' },
  runner: { tall: 2.5, eyeColour: '#ffd34d' },
  brute: { tall: 1.9, eyeColour: TEAL },
};

/** What drawing needs besides the demons themselves. */
export interface DemonMotion {
  /** Time used for the walking motion; hold it still to stop the motion. */
  walkSeconds: number;
  /** Demons showing a hit, by id (from effects.ts). */
  flashes: ReadonlyMap<number, number>;
}

/**
 * Draws one demon. The body is drawn in units of its radius, with (0, 0)
 * between the feet and negative y upwards.
 */
function drawDemon(
  context: CanvasRenderingContext2D,
  view: View,
  demon: Readonly<Demon>,
  motion: DemonMotion,
): void {
  const feet = project(view, demon.x, demon.distance);
  const radius = DEMONS[demon.kind].radius * view.halfWidth * feet.scale;
  const { tall, eyeColour } = LOOKS[demon.kind];
  const step = Math.sin(motion.walkSeconds * 9 + demon.phase);
  const isFlashing = motion.flashes.has(demon.id);
  const body = isFlashing ? BONE : INK;
  const eyes = isFlashing ? INK : eyeColour;

  fillOval(context, '#1c050955', feet, radius * 1.05, radius * 0.28); // shadow

  context.save();
  context.translate(feet.x, feet.y - Math.abs(step) * radius * 0.16);
  context.scale(radius, radius);

  // Legs, then the hooded body.
  context.fillStyle = body;
  context.fillRect(-0.55, -0.5 + step * 0.1, 0.35, 0.5);
  context.fillRect(0.2, -0.5 - step * 0.1, 0.35, 0.5);
  context.beginPath();
  context.moveTo(-0.8, -0.3);
  context.quadraticCurveTo(-1.05, -tall, 0, -tall);
  context.quadraticCurveTo(1.05, -tall, 0.8, -0.3);
  context.fill();

  // A horn, an arm and an eye on each side.
  for (const side of [-1, 1]) {
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(side * 0.3, -tall + 0.15);
    context.quadraticCurveTo(side * 1.05, -tall - 0.05, side * 0.85, -tall - 0.8);
    context.quadraticCurveTo(side * 1.4, -tall + 0.1, side * 0.7, -tall + 0.5);
    context.fill();
    fillPolygon(context, body, [
      { x: side * 0.75, y: -1.25 },
      { x: side * 1.35, y: -0.75 + step * side * 0.2 },
      { x: side * 0.75, y: -0.7 },
    ]);
    fillPolygon(context, eyes, [
      { x: side * 0.14, y: -tall + 0.72 },
      { x: side * 0.58, y: -tall + 0.45 },
      { x: side * 0.5, y: -tall + 0.85 },
    ]);
  }

  // A jagged row of teeth.
  const teeth = Array.from({ length: 7 }, (_unused, index) => ({
    x: -0.4 + index * 0.133,
    y: -tall + (index % 2 === 0 ? 1.08 : 1.32),
  }));
  fillPolygon(context, eyes, teeth);

  context.restore();

  // Only brutes are tough enough to need a health bar, once hurt.
  if (demon.kind === 'brute' && demon.health < demon.fullHealth) {
    const left = feet.x - radius;
    const top = feet.y - radius * 3.1;
    const height = Math.max(3, radius * 0.16);

    context.fillStyle = INK;
    context.fillRect(left, top, radius * 2, height);
    context.fillStyle = BONE;
    context.fillRect(left, top, radius * 2 * (demon.health / demon.fullHealth), height);
  }
}

/** Draws every demon, the farthest first so that nearer ones cover them. */
export function drawDemons(
  context: CanvasRenderingContext2D,
  view: View,
  demons: readonly Demon[],
  motion: DemonMotion,
): void {
  const farToNear = [...demons].sort((first, second) => second.distance - first.distance);

  for (const demon of farToNear) {
    drawDemon(context, view, demon, motion);
  }
}
