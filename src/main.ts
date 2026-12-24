// Entry point, loaded by index.html: finds the game canvas and hands it to the
// drawing code.
import { startDrawing } from './drawing/canvas';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('index.html is missing the #game-canvas element.');
}

startDrawing(canvas);
