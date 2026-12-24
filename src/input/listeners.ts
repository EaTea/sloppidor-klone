/** Wires the browser's keyboard, mouse and touch events to `InputState`. */
import type { HeroLineOnScreen } from './conversions';
import {
  endDrag,
  moveDrag,
  moveMouse,
  pressKey,
  releaseEverything,
  releaseKey,
  startDrag,
  type InputState,
} from './inputState';

/** What the listeners need to know about the game and the screen right now. */
export interface InputSurroundings {
  heroX: () => number;
  heroLine: () => HeroLineOnScreen;
  /** False while a panel is open: nothing then steers. */
  isSteering: () => boolean;
}

/**
 * Starts listening. Called once by src/main.ts. Keys are heard on the whole
 * window; pointers only on the canvas.
 */
export function listenForInput(
  canvas: HTMLCanvasElement,
  state: InputState,
  surroundings: InputSurroundings,
): void {
  window.addEventListener('keydown', (event) => {
    // Leave browser shortcuts such as Ctrl+D or Alt+Left alone.
    if (!surroundings.isSteering() || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (pressKey(state, event.key)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => releaseKey(state, event.key));
  window.addEventListener('blur', () => releaseEverything(state));

  canvas.addEventListener('pointerdown', (event) => {
    if (surroundings.isSteering() && event.pointerType !== 'mouse') {
      startDrag(state, event.pointerId, event.clientX, surroundings.heroX());
      // Keep hearing this finger even if it slides off the canvas.
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!surroundings.isSteering()) {
      return;
    }
    if (event.pointerType === 'mouse') {
      moveMouse(state, event.clientX, surroundings.heroLine());
    } else {
      moveDrag(state, event.pointerId, event.clientX, surroundings.heroLine());
    }
  });

  for (const type of ['pointerup', 'pointercancel'] as const) {
    canvas.addEventListener(type, (event) => endDrag(state, event.pointerId));
  }
}
