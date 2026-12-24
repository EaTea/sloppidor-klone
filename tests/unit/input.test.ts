import { describe, expect, it } from 'vitest';
import {
  normaliseKey,
  targetFromDrag,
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

  it('moves relative to where a drag began, with 1.25 gain', () => {
    const drag = { pointerId: 1, startPointerX: 50, startHeroX: 0.1 };

    expect(targetFromDrag(drag, 50, line)).toBeCloseTo(0.1);
    expect(targetFromDrag(drag, 130, line)).toBeCloseTo(0.6);
    expect(targetFromDrag(drag, 900, line)).toBe(0.9);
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
    expect(state.drag).toBeNull();
  });

  it('follows the mouse', () => {
    const state = createInputState();
    moveMouse(state, 600, line);

    expect(readInput(state, 0).targetX).toBe(0.5);
  });

  it('listens only to the newest finger', () => {
    const state = createInputState();
    startDrag(state, 1, 100, 0);
    startDrag(state, 2, 300, 0);

    moveDrag(state, 1, 500, line);
    expect(state.targetX).toBe(0);
    endDrag(state, 1);
    moveDrag(state, 2, 380, line);
    expect(state.targetX).toBeCloseTo(0.5);

    endDrag(state, 2);
    expect(state.drag).toBeNull();
  });

  it('forgets the target of the last run when reset', () => {
    const state = createInputState();
    pressKey(state, 'ArrowRight');
    startDrag(state, 1, 100, 0);
    moveMouse(state, 600, line);

    resetInput(state);

    expect(readInput(state, 0).targetX).toBe(0);
    expect(state.drag).toBeNull();
  });
});
