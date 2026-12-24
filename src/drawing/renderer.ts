/** Puts one frame of the game on the canvas. */
import type { GameState } from '../rules/game';
import { computeCanvasSize } from './canvasSize';
import { drawCorridor, SCROLL_SPEED } from './corridor';
import { drawDemons } from './demons';
import { shakeOffset, type Effects } from './effects';
import { drawHero } from './hero';
import { drawParticles } from './particles';
import { computeView, type View } from './projection';
import { drawShots } from './shots';

/** The view for the canvas's present on-screen size. Also used by input. */
export function viewOfCanvas(canvas: HTMLCanvasElement): View {
  return computeView(canvas.clientWidth, canvas.clientHeight);
}

/**
 * Matches the canvas's pixel buffer to its on-screen size and scales the
 * context, so drawing can use CSS pixels. Checked every frame, which covers
 * window resizes, phone rotation and moving to a screen of another density.
 */
function fitCanvas(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): void {
  const size = computeCanvasSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio);

  // Assigning the size clears the canvas and resets the context, so only do it
  // when something changed.
  if (canvas.width !== size.bufferWidth || canvas.height !== size.bufferHeight) {
    canvas.width = size.bufferWidth;
    canvas.height = size.bufferHeight;
  }
  context.setTransform(size.pixelRatio, 0, 0, size.pixelRatio, 0, 0);
}

/**
 * Returns the function that draws a frame. Called once by src/main.ts; the
 * returned function is called every animation frame.
 */
export function createRenderer(
  canvas: HTMLCanvasElement,
): (state: GameState, effects: Effects) => void {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser cannot draw on a 2D canvas.');
  }
  // People who ask for less motion get no shake, recoil kick or running bounce.
  // The corridor still scrolls, because that is the game moving, not decoration.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /**
   * Draws back to front: corridor, demons, shots, the hero nearest the eye, and
   * particles over everything.
   */
  return (state, effects) => {
    fitCanvas(canvas, context);
    const view = viewOfCanvas(canvas);
    const calm = reducedMotion.matches;

    const shake = shakeOffset(effects, calm);

    context.translate(shake.x, shake.y);
    drawCorridor(context, view, state.elapsedSeconds * SCROLL_SPEED);
    drawDemons(context, view, state.demons, {
      walkSeconds: calm ? 0 : state.elapsedSeconds,
      flashes: effects.flashes,
    });
    drawShots(context, view, state.shots);
    drawHero(context, view, {
      x: state.hero.x,
      targetX: state.hero.targetX,
      recoil: calm ? 0 : effects.recoil,
      runSeconds: calm ? 0 : state.elapsedSeconds,
    });
    drawParticles(context, view, effects.particles);
  };
}
