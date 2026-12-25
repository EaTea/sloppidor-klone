/**
 * Highest pixel ratio the canvas is drawn at. Very dense phone screens would
 * otherwise cost many more pixels per frame for little visible gain.
 */
const MAX_PIXEL_RATIO = 2;

/** The size of the canvas's pixel buffer, and the scale used to draw into it. */
export interface CanvasSize {
  bufferWidth: number;
  bufferHeight: number;
  pixelRatio: number;
}

/**
 * Works out how many real pixels the canvas needs for its on-screen size.
 * Used by `fitCanvas` in renderer.ts; kept free of the DOM so it can be unit tested.
 */
export function computeCanvasSize(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): CanvasSize {
  const pixelRatio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);

  return {
    bufferWidth: Math.round(cssWidth * pixelRatio),
    bufferHeight: Math.round(cssHeight * pixelRatio),
    pixelRatio,
  };
}
