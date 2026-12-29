/** Puts one frame of the game on the canvas. */
import type { GameState } from '../rules/game';
import { drawArcs, drawBlasts, drawFalls, drawSplits } from './blasts';
import { drawBoneFlights } from './boneFlights';
import { computeCanvasSize } from './canvasSize';
import { drawCorridor, SCROLL_SPEED } from './corridor';
import { drawDemon } from './demons';
import { createDemonSprites } from './demonSprites';
import { farToNear } from './depthOrder';
import { drawEnemyShotLanes, drawEnemyShots, drawMarkedLanes } from './enemyShots';
import { glowsOf, hurtFlashAlpha, shakeOffset, type Effects } from './effects';
import { drawGatePair } from './gates';
import { drawHero } from './hero';
import { drawNotes } from './notes';
import { drawHurtFrame } from './hurtFrame';
import { drawGatePulses, drawPops, drawTakes } from './marks';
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
  const sprites = createDemonSprites();

  /**
   * Draws back to front: corridor, then on the floor burning ground, a bell's
   * waves (so that they never hide a demon), bursts and the lanes of enemy shots
   * and of a boss's next attack; demons and gates by distance; splitters breaking apart and bosses falling, shots, the hero
   * nearest the eye, the marks of hits, kills and gates and the bones flying to
   * the hero, then enemy shots over all of those so that no effect ever hides
   * one, and last the notes and the frame of a hurt, which do not shake. A
   * frozen (paused) picture does not shake either, or it would jitter on the
   * spot.
   */
  return (state, effects, isFrozen) => {
    fitCanvas(canvas, context);
    const view = viewOfCanvas(canvas);
    const calm = reducedMotion.matches;

    const shake = shakeOffset(effects, calm || isFrozen);

    sprites.newFrame();
    context.translate(shake.x, shake.y);
    drawCorridor(context, view, state.elapsedSeconds * SCROLL_SPEED, calm);
    drawBurningGround(context, view, state.shots, calm);
    const waves = state.shots.filter((shot) => shot.weapon === 'funeralBell');
    drawShots(context, view, waves, calm);
    drawBlasts(context, view, effects.blasts, calm);
    drawEnemyShotLanes(context, view, state.enemyShots);
    drawMarkedLanes(context, view, state.demons);
    const motion = {
      walkSeconds: calm ? 0 : state.elapsedSeconds,
      flashes: effects.flashes,
      glows: glowsOf(effects),
      calm,
      sprites,
      traits: state.setup.demonTraits,
    };
    for (const thing of farToNear(state.demons, state.gates)) {
      if (thing.type === 'demon') {
        drawDemon(context, view, thing.demon, motion);
      } else {
        drawGatePair(context, view, thing.pair);
      }
    }
    drawGatePulses(context, view, effects.pulses, calm);
    const { splitlingCount } = state.setup.demonTraits;
    drawSplits(context, view, effects.splits, splitlingCount, calm);
    drawFalls(context, view, effects.falls, calm);
    drawArcs(context, view, effects.arcs);
    drawPops(context, view, effects.pops, calm);
    const flying = state.shots.filter((shot) => shot.weapon !== 'funeralBell');
    drawShots(context, view, flying, calm);
    drawHero(context, view, {
      weapon: state.weapon.kind,
      x: state.hero.x,
      targetX: state.hero.targetX,
      recoil: calm ? 0 : effects.recoil,
      runSeconds: calm ? 0 : state.elapsedSeconds,
      hurt: effects.hurt,
      calm,
    });
    drawTakes(context, view, effects.takes, calm);
    drawParticles(context, view, effects.particles, calm);
    drawBoneFlights(
      context,
      view,
      effects.boneFlights,
      state.hero.x,
      calm,
      effects.bonesRing,
    );
    drawEnemyShots(context, view, state.enemyShots);
    context.translate(-shake.x, -shake.y);
    drawNotes(context, view, effects.notes, calm);

    drawHurtFrame(context, view, hurtFlashAlpha(effects, calm));
  };
}
