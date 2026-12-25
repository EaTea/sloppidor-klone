/**
 * Soft-edged pictures made once and then stamped, since making a gradient and
 * filling with it on every frame costs far more. Used by wallDecor.ts and
 * atmosphere.ts.
 */
import type { Colour } from './colours';

/** A canvas that is not on the page, to draw into and copy from. */
export function createSpriteCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));

  return canvas;
}

/**
 * A glow of `colour`, solid at the middle and fading to nothing, filling a
 * picture of the size given: round if that is square, otherwise an oval.
 */
export function createGlowSprite(colour: Colour, width: number, height: number): HTMLCanvasElement {
  const sprite = createSpriteCanvas(width, height);
  const context = sprite.getContext('2d')!;
  // Painted as a circle in a square of side 2, then stretched over the picture.
  context.scale(sprite.width / 2, sprite.height / 2);
  context.translate(1, 1);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  const [red, green, blue] = colour;
  for (const [stop, alpha] of [[0, 1], [0.35, 0.55], [0.7, 0.15], [1, 0]] as const) {
    gradient.addColorStop(stop, `rgba(${red},${green},${blue},${alpha})`);
  }
  context.fillStyle = gradient;
  context.fillRect(-1, -1, 2, 2);

  return sprite;
}
