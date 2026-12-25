/**
 * The air of the corridor: the molten light at the far end, and embers. Called by
 * corridor.ts after the stones, and so before anything in play, which none of it
 * ever dims or covers.
 */
import { project, type View } from './projection';
import { embersAt } from './scenery';
import { createGlowSprite } from './sprites';

/** The far light, painted at the very size it is shown, so stamping it is cheap. */
let farLight: { picture: HTMLCanvasElement; halfWidth: number } | undefined;

/** Lights the far end of the corridor, where everything comes from. */
export function drawFarLight(context: CanvasRenderingContext2D, view: View): void {
  const width = Math.round(view.halfWidth * 0.75);
  const height = Math.round(view.halfWidth * 0.66);
  if (farLight?.halfWidth !== view.halfWidth) {
    // Two picture pixels to a screen pixel, as on a dense phone screen.
    farLight = {
      picture: createGlowSprite([255, 184, 76], width * 2, height * 2),
      halfWidth: view.halfWidth,
    };
  }
  const centre = project(view, 0, 52, 1.3);

  context.globalAlpha = 0.65;
  // On whole pixels and at its painted size, so that it is copied, not resampled.
  context.drawImage(
    farLight.picture,
    Math.round(centre.x - width / 2),
    Math.round(centre.y - height / 2),
    width,
    height,
  );
  context.globalAlpha = 1;
}

/** Draws the sparks drifting by the walls. */
export function drawEmbers(
  context: CanvasRenderingContext2D,
  view: View,
  scrollDistance: number,
  seconds: number,
  calm: boolean,
): void {
  context.fillStyle = '#ffb45e';
  for (const ember of embersAt(scrollDistance, seconds, calm)) {
    const at = project(view, ember.x, ember.distance, ember.up);
    const size = Math.max(1, view.halfWidth * (0.008 + ember.size * 0.01) * at.scale);

    context.globalAlpha = 0.35 + ember.size * 0.45;
    context.fillRect(Math.round(at.x), Math.round(at.y), Math.ceil(size), Math.ceil(size * 1.4));
  }
  context.globalAlpha = 1;
}

