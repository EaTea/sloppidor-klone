/**
 * The perspective view: where a point of the game world lands on screen. Pure,
 * so it can be unit tested; used by every drawing module and by input.
 *
 *      horizonY  - - - - - - - . - - - - - - -   everything shrinks to here
 *                            / | \
 *                          /   |   \
 *      heroY    --------/------H------\------    scale = 1 on this line
 *                            <---> halfWidth
 */
import type { HeroLineOnScreen } from '../input/conversions';

/**
 * How far the eye is behind the hero's line, in world units. Something this far
 * ahead of the hero is drawn at half size.
 */
export const EYE_DISTANCE = 9;

/** The view for one screen size. All screen measures are in CSS pixels. */
export interface View extends HeroLineOnScreen {
  width: number;
  height: number;
  horizonY: number;
  heroY: number;
  /** Ceiling height in world units; depends on the shape of the screen. */
  ceilingHeight: number;
}

/** A world point on screen, with how much things there are shrunk. */
export interface ScreenPoint {
  x: number;
  y: number;
  scale: number;
}

/**
 * Lays out the view for a screen. The corridor is limited by the width on tall
 * phone screens and by the height on wide ones.
 */
export function computeView(width: number, height: number): View {
  const horizonY = height * 0.25;
  const heroY = height * 0.83;
  // At least one pixel, so a collapsed window cannot cause a division by zero.
  const halfWidth = Math.max(1, Math.min(width * 0.43, height * 0.38));

  return {
    width,
    height,
    centreX: width / 2,
    horizonY,
    heroY,
    halfWidth,
    // Tied to the screen so the ceiling stays above the horizon on tall ones.
    ceilingHeight: (1.45 * (heroY - horizonY)) / halfWidth,
  };
}

/**
 * Projects a world point. `x` and `distance` are as in the rules; `up` is the
 * height above the floor, in the same units as `x`. `distance` must stay
 * greater than -EYE_DISTANCE (in front of the eye).
 */
export function project(view: View, x: number, distance: number, up = 0): ScreenPoint {
  const scale = EYE_DISTANCE / (EYE_DISTANCE + distance);

  return {
    x: view.centreX + x * view.halfWidth * scale,
    y: view.horizonY + (view.heroY - view.horizonY) * scale - up * view.halfWidth * scale,
    scale,
  };
}
