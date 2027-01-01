/**
 * A plain bone, a shaft with two knobs at each end, drawn between any two
 * points. One shape, so that a slung bone in flight (shots.ts) and the bone
 * sling in the hero's hand (heldWeapons.ts) are plainly made of the same thing.
 *
 *      O                 O       Each end has two knobs side by side, which is
 *       =================        what tells a bone from a stick at a few pixels.
 *      O                 O
 */
import { BONE, INK } from './colours';

/** One end of a bone, in the context's present units. */
export interface End {
  x: number;
  y: number;
}

/** How far apart a pair of knobs sits, and how thick the shaft is, in knob radii. */
const KNOB_SPREAD = 0.8;
const SHAFT_HALF_WIDTH = 0.7;

/**
 * Adds one bone to the present path, grown all round by `edge`. The shaft and
 * the knobs wind the same way, so that filling the path once gives their union.
 */
function addBone(
  context: CanvasRenderingContext2D,
  [from, to]: readonly [End, End],
  radius: number,
  edge: number,
): void {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  // A step of one unit across the bone.
  const across = { x: -(to.y - from.y) / length, y: (to.x - from.x) / length };
  const half = radius * SHAFT_HALF_WIDTH + edge;

  context.moveTo(from.x - across.x * half, from.y - across.y * half);
  context.lineTo(to.x - across.x * half, to.y - across.y * half);
  context.lineTo(to.x + across.x * half, to.y + across.y * half);
  context.lineTo(from.x + across.x * half, from.y + across.y * half);
  context.closePath();

  for (const end of [from, to]) {
    for (const side of [-1, 1]) {
      const x = end.x + across.x * side * radius * KNOB_SPREAD;
      const y = end.y + across.y * side * radius * KNOB_SPREAD;

      context.moveTo(x + radius + edge, y);
      context.arc(x, y, radius + edge, 0, Math.PI * 2);
    }
  }
}

/**
 * Draws bones joined into one shape: every dark edge first, then every filling,
 * so that no edge crosses a joint. `radius` is a knob's, and `outline` how far
 * the dark edge reaches past the bone. Two fills, cheap enough for every shot.
 */
export function drawBones(
  context: CanvasRenderingContext2D,
  bones: readonly (readonly [End, End])[],
  radius: number,
  outline: number,
  colour: string = BONE,
): void {
  for (const [fill, edge] of [
    [INK, outline],
    [colour, 0],
  ] as const) {
    context.fillStyle = fill;
    context.beginPath();
    for (const bone of bones) {
      addBone(context, bone, radius, edge);
    }
    context.fill();
  }
}
