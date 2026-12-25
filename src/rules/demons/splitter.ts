/**
 * The splitter: a wide demon of three joined parts. Killing it breaks it into
 * splitlings (three as standard: `DemonTraits.splitlingCount`), so it is best
 * killed far off, while there is time for them.
 *
 *        (  )(  )(  )   --killed-->   o    o    o    0.24 apart (standard)
 */
import { DEMON_MAX_X, clamp } from '../world';
import { STANDARD_DEMON_TRAITS, walkStraight, type DemonType, type NewDemon } from './shared';

/** How far apart the splitlings appear. */
export const SPLIT_SPACING = 0.24;
/** Splitlings never appear nearer the hero than this, so there is time to act. */
export const NEAREST_SPLIT_DISTANCE = 5;
/** Each splitling's health, as a part of the splitter's full health. */
const SPLITLING_HEALTH_SHARE = 1 / 5;

/**
 * Where the splitlings of a splitter that died at a spot appear: `count` of them
 * side by side, centred on the spot, the row moved in from a wall so that they
 * keep apart. Used by SPLITTER below with the run's count, and by drawing, which
 * shows it breaking apart towards these places. Drawing relies on the default,
 * the standard count, until a run can have another.
 */
export function splitPlaces(
  x: number,
  distance: number,
  count = STANDARD_DEMON_TRAITS.splitlingCount,
): { x: number; distance: number }[] {
  // From the middle of the row to its outermost places.
  const halfRow = (SPLIT_SPACING * (count - 1)) / 2;
  const farthestMiddle = DEMON_MAX_X - halfRow;
  const middleX = clamp(x, -farthestMiddle, farthestMiddle);

  return Array.from({ length: count }, (_, index) => ({
    x: middleX + (index - (count - 1) / 2) * SPLIT_SPACING,
    distance: Math.max(NEAREST_SPLIT_DISTANCE, distance),
  }));
}

export const SPLITTER: DemonType = {
  radius: 0.2,
  health: 45,
  speed: 3.6,
  hurt: 14,
  bones: 3,
  walk: walkStraight,
  spawnsOnDeath: (parent, traits) =>
    splitPlaces(parent.x, parent.distance, traits.splitlingCount).map((place, index): NewDemon => ({
      kind: 'splitling',
      ...place,
      health: parent.fullHealth * SPLITLING_HEALTH_SHARE,
      phase: parent.phase + index * 2,
    })),
};
