/**
 * The funeral bell's shape: a bone hand bell with a teal band, a dark handle and
 * a clapper hanging below its mouth. One drawing, so that the bell in the hero's
 * hand and the one on the cards (heldWeapons.ts) are plainly the same thing.
 *
 *          (  )        <- knob, then the handle
 *           ||
 *         .-''-.       The shape's own units: (0, 0) is about the middle of the
 *        /      \      bell and negative y is up. Its mouth is about 2.4 units
 *      _/ ====== \_    across.
 *     (____________)   <- teal band above, lip below
 *           O          <- clapper
 */
import { BONE, INK, TEAL } from './colours';

/** The dark wood of the handle, light enough to show on the dark floor. */
const HANDLE = '#7a3b24';
/** How thick the handle is, and the radius of its knob and of the clapper. */
const HANDLE_WIDTH = 0.4;
const KNOB_RADIUS = 0.3;
const CLAPPER_RADIUS = 0.3;
/** Where the handle is held: the bell tips about this point. */
export const BELL_GRIP_Y = -1.45;

/** The box the drawing fills with its outline: left, top, width, height. */
export const BELL_BOUNDS = [-1.36, -2.14, 2.72, 3.8] as const;

/** A round part with a dark edge: the knob and the clapper. */
function knob(
  context: CanvasRenderingContext2D,
  colour: string,
  y: number,
  radius: number,
  outline: number,
): void {
  for (const [fill, size] of [
    [INK, radius + outline],
    [colour, radius],
  ] as const) {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(0, y, size, 0, Math.PI * 2);
    context.fill();
  }
}

/**
 * Draws a bell about (0, 0) in the context's present units, mouth down.
 * `outline` is how far the dark edge reaches past the bell: more where it must
 * show at a small size. The metal is bone, but the cards' pictures give it in
 * ink, as bone would be lost on their pale ground. The caller places, turns and
 * sizes it, and restores the context.
 */
export function drawBellShape(
  context: CanvasRenderingContext2D,
  outline = 0.14,
  metal: string = BONE,
): void {
  // The clapper first, so that the mouth overlaps it.
  knob(context, metal, 1.22, CLAPPER_RADIUS, outline);

  // The handle: a dark edge, the wood, and a knob at its end.
  context.fillStyle = INK;
  context.fillRect(-HANDLE_WIDTH / 2 - outline, -1.8, HANDLE_WIDTH + outline * 2, 1.1);
  context.fillStyle = HANDLE;
  context.fillRect(-HANDLE_WIDTH / 2, -1.8, HANDLE_WIDTH, 1.1);
  knob(context, HANDLE, -1.7, KNOB_RADIUS, outline);

  // The bell: a round crown, a waist and a flaring lip. Stroked before it is
  // filled, so that only the outer half of the dark line shows.
  context.strokeStyle = INK;
  context.lineWidth = outline * 2;
  context.lineJoin = 'round';
  context.fillStyle = metal;
  context.beginPath();
  context.moveTo(-1.2, 1.05);
  context.bezierCurveTo(-0.65, 0.65, -0.85, -0.9, 0, -0.9);
  context.bezierCurveTo(0.85, -0.9, 0.65, 0.65, 1.2, 1.05);
  context.closePath();
  context.stroke();
  context.fill();

  // The lip, and the band above it.
  context.fillStyle = INK;
  context.fillRect(-0.95, 0.74, 1.9, 0.09);
  context.fillStyle = TEAL;
  context.fillRect(-0.73, 0.27, 1.46, 0.3);
}
