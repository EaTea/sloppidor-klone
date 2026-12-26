/** The runner: fast and frail, and weaves from side to side as it comes. */
import { HERO_MAX_X, clamp } from '../world';
import { walkStraight, type Demon, type DemonMoment, type DemonType } from './shared';

/** How far a runner swings either side of its lane, and how quickly. */
const WEAVE_WIDTH = 0.22;
const WEAVE_RADIANS_PER_SECOND = 3;

/**
 * Comes on like any demon, but swings from side to side around its lane,
 * staying clear of the walls. The runner's `walk`.
 */
function weave(this: Readonly<DemonType>, demon: Demon, moment: Readonly<DemonMoment>): void {
  walkStraight.call(this, demon, moment);

  const swing = Math.sin(moment.elapsedSeconds * WEAVE_RADIANS_PER_SECOND + demon.phase);
  demon.x = clamp(demon.laneX + swing * WEAVE_WIDTH, -HERO_MAX_X, HERO_MAX_X);
}

export const RUNNER: DemonType = {
  radius: 0.11,
  health: 8,
  speed: 8,
  hurt: 8,
  bones: 1,
  walk: weave,
};
