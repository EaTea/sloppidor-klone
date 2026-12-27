/** The runner: fast and frail, and weaves from side to side as it comes. */
import { swayAroundLane, walkStraight, type Demon, type DemonMoment, type DemonType } from './shared';

/** How far a runner swings either side of its lane. */
const WEAVE_WIDTH = 0.22;

/**
 * Comes on like any demon, but swings from side to side around its lane. The
 * runner's `walk`.
 */
function weave(this: Readonly<DemonType>, demon: Demon, moment: Readonly<DemonMoment>): void {
  walkStraight.call(this, demon, moment);
  swayAroundLane(demon, moment, WEAVE_WIDTH);
}

export const RUNNER: DemonType = {
  radius: 0.11,
  health: 8,
  speed: 8,
  hurt: 8,
  bones: 1,
  walk: weave,
};
