/**
 * The grunt: the common demon, which walks straight at you unless the run's
 * traits say that it weaves, or comes faster.
 */
import { swayAroundLane, type Demon, type DemonMoment, type DemonType } from './shared';

/**
 * Comes down its lane at the run's pace for grunts, swinging round it if the run
 * says so. The grunt's `walk`, asked every step by demons.ts.
 */
function march(this: Readonly<DemonType>, demon: Demon, moment: Readonly<DemonMoment>): void {
  const { gruntSpeedFactor, gruntWeaveWidth } = moment.traits;

  demon.distance -= this.speed * gruntSpeedFactor * moment.secondsPassed;
  demon.x = demon.laneX;
  swayAroundLane(demon, moment, gruntWeaveWidth);
}

export const GRUNT: DemonType = {
  radius: 0.13,
  health: 12,
  speed: 4.6,
  hurt: 8,
  bones: 1,
  walk: march,
};
