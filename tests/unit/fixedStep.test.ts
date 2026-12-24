import { describe, expect, it } from 'vitest';
import { planFrame } from '../../src/loop/fixedStep';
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
