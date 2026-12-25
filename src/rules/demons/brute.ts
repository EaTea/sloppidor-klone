/** The brute: big, slow and tough, and it hurts most if it gets through. */
import { walkStraight, type DemonType } from './shared';

export const BRUTE: DemonType = {
  radius: 0.25,
  health: 90,
  speed: 3.1,
  hurt: 25,
  bones: 3,
  walk: walkStraight,
};
