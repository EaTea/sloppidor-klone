import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../../src/sound/music';
import {
  createMusicScheduler,
  LOOKAHEAD_SECONDS,
  START_DELAY_SECONDS,
} from '../../src/sound/musicScheduler';

/** A scheduler on a clock the test sets, noting when each note is to sound. */
function createTestScheduler() {
  const clock = { now: 100 };
  const times: number[] = [];
  const scheduler = createMusicScheduler(
    () => clock.now,
    (_note, atSeconds) => times.push(atSeconds),
  );
  return { clock, times, scheduler };
}

describe('createMusicScheduler', () => {
  it('schedules only a little ahead, and each step once', () => {
    const { clock, times, scheduler } = createTestScheduler();
    scheduler.advance('early');
    const first = [...times];

    expect(first[0]).toBeCloseTo(100 + START_DELAY_SECONDS);
    expect(Math.max(...first)).toBeLessThan(100 + LOOKAHEAD_SECONDS);
    scheduler.advance('early');
    expect(times).toEqual(first);

    for (let frame = 0; frame < 600; frame += 1) {
      clock.now += 1 / 60;
      scheduler.advance('early');
    }
    // Every time is on the grid of sixteenths, and they only go forward.
    for (const [index, time] of times.entries()) {
      const steps = (time - times[0]!) / STEP_SECONDS;
      expect(steps).toBeCloseTo(Math.round(steps));
      expect(time).toBeGreaterThanOrEqual(times[index - 1] ?? 0);
    }
  });

  it('does not play what it missed in a stall', () => {
    const { clock, times, scheduler } = createTestScheduler();
    scheduler.advance('boss');
    times.length = 0;
    clock.now += 30;
    scheduler.advance('boss');

    expect(Math.min(...times)).toBeGreaterThanOrEqual(clock.now);
    expect(times.length).toBeLessThan(12);
  });

  it('makes nothing while paused, and starts afresh after a restart', () => {
    const { clock, times, scheduler } = createTestScheduler();
    scheduler.advance('paused');
    expect(times).toEqual([]);

    scheduler.advance('early');
    const opening = times.length;
    clock.now += 5;
    scheduler.restart();
    scheduler.advance('early');
    expect(times).toHaveLength(opening * 2);
  });
});
