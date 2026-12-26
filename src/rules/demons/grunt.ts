/** The grunt: the common demon, which walks straight at you. */
import { walkStraight, type DemonType } from './shared';

export const GRUNT: DemonType = {
  radius: 0.13,
  health: 12,
  speed: 4.6,
  hurt: 8,
  bones: 1,
  walk: walkStraight,
};
