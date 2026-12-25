/**
 * What shows round the screen when the hero is hurt: bands along the four edges,
 * red inside bone, leaving the middle, where the enemy shots are, clear.
 */
import { BONE } from './colours';
import type { View } from './projection';

/** The width of the bands, as a share of the screen's shorter side. */
const BAND_SHARE = 0.035;

/**
 * Draws the frame at `alpha`, which effects.ts fades to nothing after a hurt.
 * Called by renderer.ts after everything else.
 */
export function drawHurtFrame(context: CanvasRenderingContext2D, view: View, alpha: number): void {
  if (alpha <= 0) {
    return;
  }
  const { width, height } = view;
  const band = Math.min(width, height) * BAND_SHARE;

  for (const [colour, reach, strength] of [
    ['#ff2a1c', band * 1.4, 1.4],
    [BONE, band * 0.45, 1.8],
  ] as const) {
    context.globalAlpha = Math.min(1, alpha * strength);
    context.fillStyle = colour;
    context.fillRect(0, 0, width, reach);
    context.fillRect(0, height - reach, width, reach);
    context.fillRect(0, reach, reach, height - reach * 2);
    context.fillRect(width - reach, reach, reach, height - reach * 2);
  }
  context.globalAlpha = 1;
}
