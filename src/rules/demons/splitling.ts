/** The splitling: one of the three small, quick pieces of a splitter. */
import { walkStraight, type DemonType } from './shared';

export const SPLITLING: DemonType = {
  radius: 0.09,
  // Only a fallback: a splitter gives each of its pieces a share of its own.
  health: 9,
  speed: 6,
  hurt: 5,
  // None: the splitter it came from has already paid for all its pieces.
  bones: 0,
  walk: walkStraight,
};
