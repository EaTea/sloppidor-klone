/**
 * The maths that turns keys, a mouse position or a finger drag into the x the
 * hero should head for. Pure functions, used by inputState.ts.
 */
import { HERO_MAX_X, clamp } from '../rules/world';

/** How far ahead of the hero the target is put while a direction key is held. */
const KEY_LEAD = 0.2;

/** The hero moves a little further than the finger, so thumbs need less room. */
const DRAG_GAIN = 1.25;

/** Where the corridor's middle and walls are on screen, at the hero's line. */
export interface HeroLineOnScreen {
  /** Screen x of the middle of the corridor, in CSS pixels. */
  centreX: number;
  /** CSS pixels from the middle to x = 1. */
  halfWidth: number;
}

/**
 * The name a key is remembered by. Letters are lower-cased, so that pressing or
 * releasing Shift while holding A or D cannot leave a key stuck down.
 */
export function normaliseKey(key: string): string {
  return key.length === 1 ? key.toLowerCase() : key;
}

/** Which way a (normalised) key steers: -1 left, 1 right, 0 not a steering key. */
export function directionOfKey(key: string): -1 | 0 | 1 {
  if (key === 'ArrowLeft' || key === 'a') {
    return -1;
  }
  if (key === 'ArrowRight' || key === 'd') {
    return 1;
  }
  return 0;
}

/**
 * The target while steering keys are held. Opposite keys cancel out, and two
 * keys for the same side steer no harder than one.
 */
export function targetFromKeys(heroX: number, heldKeys: Iterable<string>): number {
  let sum = 0;
  for (const key of heldKeys) {
    sum += directionOfKey(key);
  }

  return clamp(heroX + Math.sign(sum) * KEY_LEAD, -HERO_MAX_X, HERO_MAX_X);
}

/** The target for a mouse: the spot in the corridor under the pointer. */
export function targetFromMouse(pointerX: number, line: HeroLineOnScreen): number {
  return clamp((pointerX - line.centreX) / line.halfWidth, -HERO_MAX_X, HERO_MAX_X);
}

/**
 * The target after a steering finger has slid by `movedPixels`. Only movement
 * counts, never where the finger is, so a drag works anywhere on the screen.
 * Because each small move starts from the clamped target, sliding on past a
 * wall is not "saved up": the hero turns as soon as the finger does.
 */
export function targetAfterDrag(
  targetX: number,
  movedPixels: number,
  line: HeroLineOnScreen,
): number {
  const moved = (movedPixels / line.halfWidth) * DRAG_GAIN;

  return clamp(targetX + moved, -HERO_MAX_X, HERO_MAX_X);
}
