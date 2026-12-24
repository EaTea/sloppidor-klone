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
  targetAfterDrag,
  targetFromKeys,
  targetFromMouse,
  type HeroLineOnScreen,
} from './conversions';

/** Changed in place by the functions below. */
export interface InputState {
  heldKeys: Set<string>;
  /**
   * Every finger (or pen) now down: its pointer id, and the screen x it was last
   * seen at. A Map keeps the order they landed in; the newest one steers.
   */
  fingers: Map<number, number>;
  targetX: number;
}

/** Nothing held, heading for the middle (where a new hero stands). */
export function createInputState(): InputState {
  return { heldKeys: new Set(), fingers: new Map(), targetX: 0 };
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
  state.fingers.clear();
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

/** The finger that steers: the newest still down. Undefined if there is none. */
function steeringFinger(state: InputState): number | undefined {
  return [...state.fingers.keys()].at(-1);
}

/**
 * A finger landed, and takes over the steering. The hero is held where it is
 * until the finger moves.
 */
export function startDrag(
  state: InputState,
  pointerId: number,
  pointerX: number,
  heroX: number,
): void {
  state.fingers.set(pointerId, pointerX);
  state.targetX = heroX;
}

/**
 * A finger moved. Only the steering one moves the target, but the others are
 * still followed, so that one can take over later without a jump.
 */
export function moveDrag(
  state: InputState,
  pointerId: number,
  pointerX: number,
  line: HeroLineOnScreen,
): void {
  const previousX = state.fingers.get(pointerId);
  if (previousX === undefined) {
    return;
  }

  state.fingers.set(pointerId, pointerX);
  if (pointerId === steeringFinger(state)) {
    state.targetX = targetAfterDrag(state.targetX, pointerX - previousX, line);
  }
}

/**
 * A finger lifted. If it was steering, the one that landed before it takes over
 * again, so a stray touch cannot cut the player off. With none left, the hero
 * still finishes moving to where it was sent.
 */
export function endDrag(state: InputState, pointerId: number): void {
  state.fingers.delete(pointerId);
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
