import { describe, expect, it } from 'vitest';
import {
  normaliseKey,
  targetAfterDrag,
  targetFromKeys,
  targetFromMouse,
} from '../../src/input/conversions';
import {
  createInputState,
  endDrag,
  moveDrag,
  moveMouse,
  pressKey,
  readInput,
  releaseEverything,
  releaseKey,
  resetInput,
  startDrag,
} from '../../src/input/inputState';

const line = { centreX: 500, halfWidth: 200 };

describe('conversions', () => {
  it('lower-cases letters but leaves named keys alone', () => {
    expect(normaliseKey('A')).toBe('a');
    expect(normaliseKey('ArrowLeft')).toBe('ArrowLeft');
  });

  it('steers by arrows and A/D, cancelling opposites', () => {
    expect(targetFromKeys(0, ['ArrowLeft'])).toBeCloseTo(-0.2);
    expect(targetFromKeys(0, ['d'])).toBeCloseTo(0.2);
    expect(targetFromKeys(0, ['d', 'ArrowRight'])).toBeCloseTo(0.2);
    expect(targetFromKeys(0.3, ['a', 'd'])).toBeCloseTo(0.3);
    expect(targetFromKeys(0.85, ['d'])).toBe(0.9);
  });

  it('maps the mouse to the corridor under it, within the walls', () => {
    expect(targetFromMouse(500, line)).toBe(0);
    expect(targetFromMouse(600, line)).toBe(0.5);
    expect(targetFromMouse(0, line)).toBe(-0.9);
  });

  it('moves by the distance dragged, with 1.25 gain, up to the walls', () => {
    expect(targetAfterDrag(0.1, 0, line)).toBeCloseTo(0.1);
    expect(targetAfterDrag(0.1, 80, line)).toBeCloseTo(0.6);
    expect(targetAfterDrag(0.1, 850, line)).toBe(0.9);
  });
});

describe('input state', () => {
  it('claims only steering keys', () => {
    const state = createInputState();

    expect(pressKey(state, 'x')).toBe(false);
    expect(pressKey(state, 'D')).toBe(true);
  });

  it('releases a letter whatever its case when it comes up', () => {
    const state = createInputState();
    pressKey(state, 'a');
    releaseKey(state, 'A');

    expect(state.heldKeys.size).toBe(0);
  });

  it('keeps the last target after keys are released', () => {
    const state = createInputState();
    pressKey(state, 'ArrowRight');
    expect(readInput(state, 0.4).targetX).toBeCloseTo(0.6);

    releaseKey(state, 'ArrowRight');
    expect(readInput(state, 0.5).targetX).toBeCloseTo(0.6);
  });

  it('forgets held keys and drags on losing focus', () => {
    const state = createInputState();
    pressKey(state, 'a');
    startDrag(state, 1, 100, 0);
    releaseEverything(state);

    expect(state.heldKeys.size).toBe(0);
    expect(state.fingers.size).toBe(0);
  });

  it('follows the mouse', () => {
    const state = createInputState();
    moveMouse(state, 600, line);

    expect(readInput(state, 0).targetX).toBe(0.5);
  });

  it('turns back at once after dragging far past a wall', () => {
    const state = createInputState();
    startDrag(state, 1, 100, 0);
    moveDrag(state, 1, 900, line);
    expect(state.targetX).toBe(0.9);

    moveDrag(state, 1, 884, line);
    expect(state.targetX).toBeLessThan(0.9);
  });

  it('holds the hero still when a finger lands', () => {
    const state = createInputState();
    moveMouse(state, 600, line);
    startDrag(state, 1, 100, 0.2);

    expect(readInput(state, 0.2).targetX).toBe(0.2);
  });

  it('steers with the newest finger, then hands back to the one before', () => {
    const state = createInputState();
    startDrag(state, 1, 100, 0);
    startDrag(state, 2, 300, 0);

    // The older finger is followed but does not steer.
    moveDrag(state, 1, 500, line);
    expect(state.targetX).toBe(0);
    moveDrag(state, 2, 380, line);
    expect(state.targetX).toBeCloseTo(0.5);

    // It carries on from where it now is, without a jump.
    endDrag(state, 2);
    expect(state.targetX).toBeCloseTo(0.5);
    moveDrag(state, 1, 420, line);
    expect(state.targetX).toBeCloseTo(0);

    endDrag(state, 1);
    expect(state.fingers.size).toBe(0);
  });

  it('ignores a finger that never landed on the canvas', () => {
    const state = createInputState();
    moveDrag(state, 7, 500, line);

    expect(state.targetX).toBe(0);
  });

  it('forgets the target of the last run when reset', () => {
    const state = createInputState();
    pressKey(state, 'ArrowRight');
    startDrag(state, 1, 100, 0);
    moveMouse(state, 600, line);

    resetInput(state);

    expect(readInput(state, 0).targetX).toBe(0);
    expect(state.fingers.size).toBe(0);
  });
});
