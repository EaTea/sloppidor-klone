/**
 * Turns uneven screen frames into whole rules steps of equal length, so the
 * game behaves the same on a 30 Hz, 60 Hz or 144 Hz screen.
 */
import { TICK_SECONDS } from '../rules/world';

/**
 * The most time one frame may make up. After a pause (a hidden tab, a stalled
 * phone) the game carries on from where it was instead of rushing ahead.
 */
export const MAX_FRAME_SECONDS = 0.1;

/** Stops rounding crumbs from turning a whole step into "not quite yet". */
const TIME_TOLERANCE_SECONDS = 1e-9;

/** What one frame should do. */
export interface FramePlan {
  /** How many rules steps to run now. */
  ticks: number;
  /** Time left over, to pass in with the next frame. */
  carriedSeconds: number;
}

/**
 * Works out how many steps are due, given the time left over from earlier
 * frames and the time since the last one. Used by `startFrameLoop`.
 */
export function planFrame(carriedSeconds: number, frameSeconds: number): FramePlan {
  // Never negative: the first frame's timestamp can be slightly in the past.
  const usableSeconds = Math.min(Math.max(frameSeconds, 0), MAX_FRAME_SECONDS);
  const availableSeconds = carriedSeconds + usableSeconds;
  const ticks = Math.floor((availableSeconds + TIME_TOLERANCE_SECONDS) / TICK_SECONDS);

  return { ticks, carriedSeconds: Math.max(0, availableSeconds - ticks * TICK_SECONDS) };
}

/**
 * How far into the next step the game is, from 0 to 1, given the time a frame
 * plan left over. Drawing blends between the last two steps by it (see
 * drawing/smoothMotion.ts). Used by `startFrameLoop`.
 */
export function stepFraction(carriedSeconds: number): number {
  return Math.min(1, carriedSeconds / TICK_SECONDS);
}
