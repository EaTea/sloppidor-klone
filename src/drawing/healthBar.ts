/** The bar over a tough demon that has been hurt. Drawn by demons.ts. */
import { BONE, FIRE, INK } from './colours';

/**
 * Draws a framed bar showing `share` (0 to 1) of a demon's health: bone for what
 * is left, edged in orange where it ends, on a dark red trough.
 */
export function drawHealthBar(
  context: CanvasRenderingContext2D,
  share: number,
  left: number,
  top: number,
  width: number,
): void {
  const height = Math.max(3, width * 0.075);
  const filled = width * Math.max(0, Math.min(1, share));

  context.fillStyle = INK;
  context.fillRect(left - 1, top - 1, width + 2, height + 2);
  context.fillStyle = '#6a1a26';
  context.fillRect(left, top, width, height);
  context.fillStyle = BONE;
  context.fillRect(left, top, filled, height);
  context.fillStyle = FIRE;
  context.fillRect(left + filled - Math.min(2, filled), top, Math.min(2, filled), height);
}
