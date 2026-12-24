/**
 * Demons seen from the front: a hooded figure with horns, arms, glowing eyes and
 * teeth. Pale all over for a moment when hit. Each kind has an outline of its own
 * as well as a colour, so it can be told far off and without seeing colour:
 *
 *      grunt: \_/   two short horns       runner:  |   one tall spike, thin
 *             (_)                                  (|)  violet
 *
 *      brute: <(___)>   spiked shoulders of bone, horns out sideways, blue
 */
import { DEMONS, type Demon, type DemonKind } from '../rules/demons';
import { BONE, INK, TEAL } from './colours';
import { project, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** What tells the kinds apart, besides their size (which is in the rules). */
interface DemonLook {
  /** Height of the body, in radii. */
  tall: number;
  /** Width of the body, as a multiple of the usual. */
  wide: number;
  bodyColour: string;
  eyeColour: string;
  /** Draws what stands out from the body, behind it, in `colour`. */
  drawOutline: (context: CanvasRenderingContext2D, tall: number, colour: string) => void;
}

/** Two short upright horns: a grunt's. */
function drawHorns(context: CanvasRenderingContext2D, tall: number, colour: string): void {
  context.fillStyle = colour;
  for (const side of [-1, 1]) {
    context.beginPath();
    context.moveTo(side * 0.3, -tall + 0.15);
    context.quadraticCurveTo(side * 1.05, -tall - 0.05, side * 0.85, -tall - 0.8);
    context.quadraticCurveTo(side * 1.4, -tall + 0.1, side * 0.7, -tall + 0.5);
    context.fill();
  }
}

/** One tall spike on the crown, and streamers to the sides: a runner's. */
function drawSpike(context: CanvasRenderingContext2D, tall: number, colour: string): void {
  fillPolygon(context, colour, [
    { x: -0.32, y: -tall + 0.3 },
    { x: 0, y: -tall - 1.3 },
    { x: 0.32, y: -tall + 0.3 },
  ]);
  for (const side of [-1, 1]) {
    fillPolygon(context, colour, [
      { x: side * 0.4, y: -tall + 0.9 },
      { x: side * 1.5, y: -tall + 0.6 },
      { x: side * 0.5, y: -tall + 1.4 },
    ]);
  }
}

/** Horns straight out to the sides and spiked bone shoulders: a brute's. */
function drawShoulders(context: CanvasRenderingContext2D, tall: number, colour: string): void {
  for (const side of [-1, 1]) {
    fillPolygon(context, colour, [
      { x: side * 0.35, y: -tall + 0.1 },
      { x: side * 1.45, y: -tall - 0.35 },
      { x: side * 0.6, y: -tall + 0.5 },
    ]);
    fillPolygon(context, BONE, [
      { x: side * 0.6, y: -1.35 },
      { x: side * 0.95, y: -1.75 },
      { x: side * 1.1, y: -1.4 },
      { x: side * 1.55, y: -1.45 },
      { x: side * 1.25, y: -0.9 },
      { x: side * 0.75, y: -0.85 },
    ]);
  }
}

const LOOKS: Record<DemonKind, DemonLook> = {
  grunt: { tall: 1.9, wide: 1, bodyColour: INK, eyeColour: '#ffd34d', drawOutline: drawHorns },
  runner: {
    tall: 2.5,
    wide: 0.8,
    bodyColour: '#6230a8',
    eyeColour: '#ffffff',
    drawOutline: drawSpike,
  },
  brute: {
    tall: 1.9,
    wide: 1.15,
    bodyColour: '#17384f',
    eyeColour: TEAL,
    drawOutline: drawShoulders,
  },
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
 * between the feet and negative y upwards. Called by renderer.ts in depth order.
 */
export function drawDemon(
  context: CanvasRenderingContext2D,
  view: View,
  demon: Readonly<Demon>,
  motion: DemonMotion,
): void {
  const feet = project(view, demon.x, demon.distance);
  const radius = DEMONS[demon.kind].radius * view.halfWidth * feet.scale;
  const { tall, wide, bodyColour, eyeColour, drawOutline } = LOOKS[demon.kind];
  const step = Math.sin(motion.walkSeconds * 9 + demon.phase);
  const isFlashing = motion.flashes.has(demon.id);
  const body = isFlashing ? BONE : bodyColour;
  const eyes = isFlashing ? INK : eyeColour;

  fillOval(context, '#1c050955', feet, radius * 1.05, radius * 0.28); // shadow

  context.save();
  context.translate(feet.x, feet.y - Math.abs(step) * radius * 0.16);
  context.scale(radius, radius);

  // What stands out, then the legs and the hooded body.
  drawOutline(context, tall, body);
  context.fillStyle = body;
  context.fillRect(-0.55, -0.5 + step * 0.1, 0.35, 0.5);
  context.fillRect(0.2, -0.5 - step * 0.1, 0.35, 0.5);
  context.beginPath();
  context.moveTo(-0.8 * wide, -0.3);
  context.quadraticCurveTo(-1.05 * wide, -tall, 0, -tall);
  context.quadraticCurveTo(1.05 * wide, -tall, 0.8 * wide, -0.3);
  context.fill();

  // An arm and an eye on each side.
  for (const side of [-1, 1]) {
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
