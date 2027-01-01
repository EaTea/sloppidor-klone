/**
 * Where a slung bone has just been, worked out backwards from where it is, for
 * the trail that shots.ts draws behind it. A bounce is an exact reflection (see
 * rules/weapons/boneSling.ts), so the path needs no memory of the flight.
 */
import { WALL_X } from '../rules/weapons/shared';

/** One corner or end of a bone's trail, in the rules' coordinates. */
export interface TrailPoint {
  x: number;
  distance: number;
  /** True where the bone turned back at a wall. */
  isBounce: boolean;
}

/**
 * The path a bone has flown over its last `length` units of distance: the bone
 * itself first, then a point for every wall it bounced off, newest first, then
 * the tail. `drift` is its sideways movement for each unit of distance now.
 */
export function boneTrail(
  x: number,
  drift: number,
  distance: number,
  length: number,
): TrailPoint[] {
  const points: TrailPoint[] = [{ x, distance, isBounce: false }];
  let current = x;
  // Sideways movement for each unit going back in time.
  let backwards = -drift;
  let flownBack = 0;

  while (backwards !== 0) {
    const wall = Math.sign(backwards) * WALL_X;
    const toWall = (wall - current) / backwards;

    if (flownBack + toWall >= length) {
      break;
    }
    flownBack += toWall;
    current = wall;
    backwards = -backwards;
    points.push({ x: current, distance: distance - flownBack, isBounce: true });
  }

  points.push({
    x: current + backwards * (length - flownBack),
    distance: distance - length,
    isBounce: false,
  });
  return points;
}
