/** Puts one frame of the game on the canvas. */
import type { GameState } from '../rules/game';
import { drawArcs, drawBlasts, drawFalls, drawSplits } from './blasts';
import { computeCanvasSize } from './canvasSize';
import { BONE } from './colours';
import { drawCorridor, SCROLL_SPEED } from './corridor';
import { drawDemon } from './demons';
import { farToNear } from './depthOrder';
import { drawEnemyShotLanes, drawEnemyShots, drawMarkedLanes } from './enemyShots';
import { glowsOf, hurtFlashAlpha, shakeOffset, type Effects } from './effects';
import { drawGatePair } from './gates';
import { drawHero } from './hero';
import { drawNotes } from './notes';
import { drawParticles } from './particles';
import { computeView, type View } from './projection';
import { drawBurningGround, drawShots } from './shots';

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
): (state: GameState, effects: Effects, isFrozen: boolean) => void {
  // Opaque, since the corridor covers every pixel; the browser then has less
  // blending to do.
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) {
    throw new Error('This browser cannot draw on a 2D canvas.');
  }
  // People who ask for less motion get no shake, recoil kick or running bounce.
  // The corridor still scrolls, because that is the game moving, not decoration.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /**
   * Draws back to front: corridor, then on the floor burning ground, bursts and
   * the lanes of enemy shots and of a boss's next attack; demons and gates by
   * distance; splitters breaking apart and bosses falling, shots, the hero
   * nearest the eye, enemy shots over all of those so that they are never
   * hidden, particles, then notes and the hurt flash over everything, which do
   * not shake. A frozen (paused) picture does not shake either, or it would
   * jitter on the spot.
   */
  return (state, effects, isFrozen) => {
    fitCanvas(canvas, context);
    const view = viewOfCanvas(canvas);
    const calm = reducedMotion.matches;

    const shake = shakeOffset(effects, calm || isFrozen);

    context.translate(shake.x, shake.y);
    drawCorridor(context, view, state.elapsedSeconds * SCROLL_SPEED, calm);
    drawBurningGround(context, view, state.shots, calm);
    drawBlasts(context, view, effects.blasts, calm);
    drawEnemyShotLanes(context, view, state.enemyShots);
    drawMarkedLanes(context, view, state.demons);
    const motion = {
      walkSeconds: calm ? 0 : state.elapsedSeconds,
      flashes: effects.flashes,
      glows: glowsOf(effects),
      calm,
    };
    for (const thing of farToNear(state.demons, state.gates)) {
      if (thing.type === 'demon') {
        drawDemon(context, view, thing.demon, motion);
      } else {
        drawGatePair(context, view, thing.pair);
      }
    }
    drawSplits(context, view, effects.splits, calm);
    drawFalls(context, view, effects.falls, calm);
    drawArcs(context, view, effects.arcs);
    drawShots(context, view, state.shots, calm);
    drawHero(context, view, {
      weapon: state.weapon.kind,
      x: state.hero.x,
      targetX: state.hero.targetX,
      recoil: calm ? 0 : effects.recoil,
      runSeconds: calm ? 0 : state.elapsedSeconds,
    });
    drawEnemyShots(context, view, state.enemyShots);
    drawParticles(context, view, effects.particles);
    context.translate(-shake.x, -shake.y);
    drawNotes(context, view, effects.notes, calm);

    context.globalAlpha = hurtFlashAlpha(effects, calm);
    context.fillStyle = BONE;
    context.fillRect(0, 0, view.width, view.height);
    context.globalAlpha = 1;
  };
}
