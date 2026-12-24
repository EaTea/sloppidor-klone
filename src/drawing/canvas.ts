import { computeCanvasSize } from './canvasSize';

/** Fill colour of the corridor. src/style.css uses the same value for the page. */
const BACKGROUND_COLOUR = '#4a0a18';

/**
 * Matches the canvas's pixel buffer to its on-screen size and scales the
 * context, so later drawing can use CSS pixels. Called by `startDrawing` on
 * load and on every window resize. Changing the buffer size clears the canvas,
 * so the caller has to redraw afterwards.
 */
function resizeCanvas(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
  const size = computeCanvasSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);

  canvas.width = size.bufferWidth;
  canvas.height = size.bufferHeight;
  context.setTransform(size.pixelRatio, 0, 0, size.pixelRatio, 0, 0);
}

/** Paints the empty corridor. For now this is the whole picture. */
function drawBackground(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
  context.fillStyle = BACKGROUND_COLOUR;
  context.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
}

/**
 * Sizes and draws the canvas now, and again whenever the window changes size.
 * The entry point (src/main.ts) calls this once.
 */
export function startDrawing(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser cannot draw on a 2D canvas.');
  }

  /** Resizes then repaints; runs on load and as the window resize listener. */
  const redraw = (): void => {
    resizeCanvas(canvas, context);
    drawBackground(canvas, context);
  };

  window.addEventListener('resize', redraw);
  redraw();
}
