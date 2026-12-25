/**
 * The splitter: a wide demon of three joined parts. Killing it breaks it into
 * three splitlings, so it is best killed far off, while there is time for them.
 *
 *        (  )(  )(  )   --killed-->   o    o    o    0.24 apart
 */
import { DEMON_MAX_X, clamp } from '../world';
import { walkStraight, type DemonType, type NewDemon } from './shared';

/** How far apart the splitlings appear. */
export const SPLIT_SPACING = 0.24;
/** Splitlings never appear nearer the hero than this, so there is time to act. */
export const NEAREST_SPLIT_DISTANCE = 5;
/** Each splitling's health, as a part of the splitter's full health. */
const SPLITLING_HEALTH_SHARE = 1 / 5;

/**
 * Where the splitlings of a splitter that died at a spot appear: side by side,
 * the row moved in from a wall so that they keep apart. Also used by drawing,
 * which shows it breaking apart towards these places.
 */
export function splitPlaces(x: number, distance: number): { x: number; distance: number }[] {
  const farthestMiddle = DEMON_MAX_X - SPLIT_SPACING;
  const middleX = clamp(x, -farthestMiddle, farthestMiddle);

  return [-SPLIT_SPACING, 0, SPLIT_SPACING].map((aside) => ({
    x: middleX + aside,
    distance: Math.max(NEAREST_SPLIT_DISTANCE, distance),
  }));
}

export const SPLITTER: DemonType = {
  radius: 0.2,
  health: 45,
  speed: 3.6,
  hurt: 14,
  walk: walkStraight,
  spawnsOnDeath: (parent) =>
    splitPlaces(parent.x, parent.distance).map((place, index): NewDemon => ({
      kind: 'splitling',
      ...place,
      health: parent.fullHealth * SPLITLING_HEALTH_SHARE,
      phase: parent.phase + index * 2,
    })),
};
