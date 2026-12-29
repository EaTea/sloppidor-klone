/**
 * The grave sickle's shape: a curved bone blade on a short dark handle, bound in
 * teal. One drawing, so that the sickle in flight (shots.ts) and the one in the
 * hero's hand and on the cards (heldWeapons.ts) are plainly the same thing.
 *
 *         .--~~--.          The shape's own units: (0, 0) is about the middle,
 *       /   .--.   \        where it spins, and negative y is up. The blade is
 *      tip /     \  |       about two units across.
 *                 /  /
 *              [==]'        <- teal binding, then the handle
 *              |  |
 */
import { BONE, INK, TEAL } from './colours';

/** The dark wood of the handle, light enough to show on the dark floor. */
const HANDLE = '#7a3b24';
/** How thick the handle is. */
const HANDLE_WIDTH = 0.34;

/** The box the drawing fills with its outline: left, top, width, height. */
export const SICKLE_BOUNDS = [-1.4, -1.32, 2.6, 3.12] as const;

/** One stroke of the handle, from under the blade to its butt. */
function handle(context: CanvasRenderingContext2D, colour: string, width: number): void {
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(0, 0.45);
  context.lineTo(0, 1.45);
  context.stroke();
}

/**
 * Draws a sickle about (0, 0) in the context's present units, its blade up and
 * curling over to a point on the left. `outline` is how far the dark edge
 * reaches past the blade: more where it must show at a small size. The blade is
 * bone, but the cards' pictures give it in ink, as bone would be lost on their
 * pale ground. The caller places, turns and sizes it, and restores the context.
 */
export function drawSickleShape(
  context: CanvasRenderingContext2D,
  outline = 0.14,
  blade: string = BONE,
): void {
  context.lineCap = 'round';
  handle(context, INK, HANDLE_WIDTH + outline * 2);
  handle(context, HANDLE, HANDLE_WIDTH);

  // The blade: out along its back from the neck to the point, and in along its
  // edge. Stroked before it is filled, so that only the outer half of the dark
  // line shows.
  context.strokeStyle = INK;
  context.lineWidth = outline * 2;
  // Mitred, so that the blade ends in a point and not a blob.
  context.lineJoin = 'miter';
  context.miterLimit = 4;
  context.fillStyle = blade;
  context.beginPath();
  context.moveTo(0.16, 0.5);
  context.bezierCurveTo(1.28, 0.36, 1.34, -1.14, 0.08, -1.14);
  context.bezierCurveTo(-0.5, -1.14, -0.98, -0.86, -1.22, -0.36);
  context.bezierCurveTo(-0.8, -0.7, -0.4, -0.74, 0, -0.66);
  context.bezierCurveTo(0.6, -0.54, 0.6, 0.08, -0.15, 0.28);
  context.closePath();
  context.stroke();
  context.fill();

  // Binding where the blade is fixed, and a band at the butt.
  context.fillStyle = INK;
  context.fillRect(-0.29, 0.34, 0.58, 0.36);
  context.fillStyle = TEAL;
  context.fillRect(-0.23, 0.4, 0.46, 0.24);
  context.fillRect(-0.18, 1.27, 0.36, 0.15);
}
