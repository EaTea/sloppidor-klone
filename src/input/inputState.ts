/**
 * Remembers what the player is doing between steps. No DOM: listeners.ts feeds
 * it browser events, and src/main.ts reads it once per rules step.
 *
 *   keyboard --> pressKey / releaseKey --+
 *   mouse    --> moveMouse --------------+--> targetX --> readInput --> rules
 *   finger   --> startDrag / moveDrag ---+
 *
 * Whichever was used last sets the target; held keys win while they are held.
 */
import type { HeroInput } from '../rules/game';
import {
  directionOfKey,
  normaliseKey,
  targetFromDrag,
  targetFromKeys,
  targetFromMouse,
  type Drag,
  type HeroLineOnScreen,
} from './conversions';

/** Changed in place by the functions below. */
export interface InputState {
  heldKeys: Set<string>;
  drag: Drag | null;
  targetX: number;
}

/** Nothing held, heading for the middle (where a new hero stands). */
export function createInputState(): InputState {
  return { heldKeys: new Set(), drag: null, targetX: 0 };
}

/** Notes a key going down. Returns true if it steers the hero. */
export function pressKey(state: InputState, key: string): boolean {
  const name = normaliseKey(key);
  if (directionOfKey(name) === 0) {
    return false;
  }

  state.heldKeys.add(name);
  return true;
}

/** Notes a key coming up. */
export function releaseKey(state: InputState, key: string): void {
  state.heldKeys.delete(normaliseKey(key));
}

/**
 * Forgets everything held. Needed when the window loses focus, because the
 * matching "up" events then never arrive.
 */
export function releaseEverything(state: InputState): void {
  state.heldKeys.clear();
  state.drag = null;
}

/**
 * Back to how a new run starts: nothing held, heading for the middle. Stops a
 * run from inheriting where the last one was steering.
 */
export function resetInput(state: InputState): void {
  releaseEverything(state);
  state.targetX = 0;
}

/** The mouse moved: head for the pointer. */
export function moveMouse(state: InputState, pointerX: number, line: HeroLineOnScreen): void {
  state.targetX = targetFromMouse(pointerX, line);
}

/** A finger landed. A second finger takes over from the first. */
export function startDrag(
  state: InputState,
  pointerId: number,
  pointerX: number,
  heroX: number,
): void {
  state.drag = { pointerId, startPointerX: pointerX, startHeroX: heroX };
}

/** A finger moved. Ignored unless it is the one doing the steering. */
export function moveDrag(
  state: InputState,
  pointerId: number,
  pointerX: number,
  line: HeroLineOnScreen,
): void {
  if (state.drag?.pointerId === pointerId) {
    state.targetX = targetFromDrag(state.drag, pointerX, line);
  }
}

/** A finger lifted. The hero still finishes moving to where it was sent. */
export function endDrag(state: InputState, pointerId: number): void {
  if (state.drag?.pointerId === pointerId) {
    state.drag = null;
  }
}

/**
 * The input for the next rules step. Held keys push the target just ahead of
 * the hero each step; after release the hero finishes that short lead.
 */
export function readInput(state: InputState, heroX: number): HeroInput {
  if (state.heldKeys.size > 0) {
    state.targetX = targetFromKeys(heroX, state.heldKeys);
  }

  return { targetX: state.targetX };
}
