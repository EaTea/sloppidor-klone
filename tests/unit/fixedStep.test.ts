import { afterEach, describe, expect, it, vi } from 'vitest';
import { planFrame, stepFraction } from '../../src/loop/fixedStep';
import { startFrameLoop } from '../../src/loop/frameLoop';
import { TICK_SECONDS } from '../../src/rules/world';

/** Feeds a second of equal frames through the planner and counts the steps. */
function ticksInOneSecond(framesPerSecond: number): number {
  let carried = 0;
  let ticks = 0;

  for (let frame = 0; frame < framesPerSecond; frame += 1) {
    const plan = planFrame(carried, 1 / framesPerSecond);
    carried = plan.carriedSeconds;
    ticks += plan.ticks;
  }
  return ticks;
}

describe('planFrame', () => {
  it.each([30, 60, 75, 144])('runs 60 steps a second at %i frames a second', (rate) => {
    expect(ticksInOneSecond(rate)).toBe(60);
  });

  it('carries a part step over to the next frame', () => {
    const first = planFrame(0, TICK_SECONDS * 0.75);
    expect(first.ticks).toBe(0);

    const second = planFrame(first.carriedSeconds, TICK_SECONDS * 0.75);
    expect(second.ticks).toBe(1);
    expect(second.carriedSeconds).toBeCloseTo(TICK_SECONDS / 2, 10);
  });

  it('makes up at most a tenth of a second after a stall', () => {
    expect(planFrame(0, 30).ticks).toBe(6);
  });

  it('ignores time running backwards', () => {
    expect(planFrame(0, -1)).toEqual({ ticks: 0, carriedSeconds: 0 });
  });
});

describe('the fraction of a step left over', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs from none to all of a step', () => {
    expect(stepFraction(0)).toBe(0);
    expect(stepFraction(TICK_SECONDS / 4)).toBeCloseTo(0.25);
    expect(stepFraction(TICK_SECONDS * 2)).toBe(1);
  });

  it('is told to each picture by the frame loop', () => {
    let onFrame: FrameRequestCallback = () => {};
    vi.stubGlobal('performance', { now: () => 0 });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      onFrame = callback;
    });
    const fractions: number[] = [];
    startFrameLoop(
      () => {},
      (fraction) => fractions.push(fraction),
    );

    // Frames of a 90 Hz screen: two thirds of a step each.
    for (let frame = 1; frame <= 3; frame += 1) {
      onFrame((frame * 1000) / 90);
    }

    expect(fractions[0]).toBeCloseTo(2 / 3);
    expect(fractions[1]).toBeCloseTo(1 / 3);
    expect(fractions[2]).toBeCloseTo(0);
  });
});
