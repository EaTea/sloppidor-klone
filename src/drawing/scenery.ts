/**
 * What goes where along the corridor, worked out from numbers alone, so that it
 * can be unit tested. The corridor is cut into slices that are numbered from the
 * start of the run; a slice's number decides everything about it, so its slabs
 * and bones scroll past unchanged instead of popping or swimming.
 *
 *     near --------------------------------------------------> far
 *     slice number:   0      1        2      3       4      5
 *     in its walls:  rib  torches    rib  niches    rib  torches
 *
 * corridor.ts draws the slices, wallDecor.ts the niches and torches, and
 * atmosphere.ts the embers.
 */

/** World units along the corridor that one slice covers. */
export const SLICE_LENGTH = 4;

/** What a niche holds. */
export type NicheContents = 'skull' | 'skullPile' | 'longBones' | 'crossedBones';

const NICHE_CONTENTS: readonly NicheContents[] = [
  'skull',
  'skullPile',
  'longBones',
  'crossedBones',
];

/** Everything about one slice that varies. */
export interface SlicePlan {
  /** An arched rib stands at the near edge of every other slice. */
  hasRib: boolean;
  /** What the slices between ribs have in their walls: torches or niches. */
  hasTorches: boolean;
  hasNiches: boolean;
  /** What the left and right niches hold, if there are niches. */
  niches: readonly [NicheContents, NicheContents];
  /** Where the lengthwise floor joints run, left and right of the middle (x). */
  floorJoints: readonly [number, number];
}

/**
 * A number from 0 up to (not including) 1 that looks random but depends only on
 * what is passed in: the same place gives the same slab every frame.
 */
export function hashOf(number: number, salt: number): number {
  let value = Math.imul(number | 0, 0x27d4eb2d) ^ Math.imul((salt | 0) + 1, 0x165667b1);
  value = Math.imul(value ^ (value >>> 15), 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);

  return ((value ^ (value >>> 16)) >>> 0) / 2 ** 32;
}

/** The look of the slice with this number. Used by corridor.ts. */
export function planSlice(number: number): SlicePlan {
  /** What one of the slice's two niches holds. */
  const pick = (salt: number): NicheContents =>
    NICHE_CONTENTS[Math.floor(hashOf(number, salt) * NICHE_CONTENTS.length)]!;

  return {
    hasRib: number % 2 === 0,
    hasTorches: ((number % 4) + 4) % 4 === 1,
    hasNiches: ((number % 4) + 4) % 4 === 3,
    niches: [pick(1), pick(2)],
    floorJoints: [-0.2 - hashOf(number, 3) * 0.65, 0.2 + hashOf(number, 4) * 0.65],
  };
}

/** Where a slice now is: `number` names it, `nearDistance` is from the hero. */
export interface PlacedSlice {
  number: number;
  nearDistance: number;
}

/**
 * The slices around the view once `scrollDistance` world units have gone by,
 * farthest first, which is the order to draw them in.
 */
export function slicesAt(scrollDistance: number): PlacedSlice[] {
  const passed = Math.floor(scrollDistance / SLICE_LENGTH);
  const offset = scrollDistance - passed * SLICE_LENGTH;
  const slices: PlacedSlice[] = [];
  for (let index = 10; index >= -3; index -= 1) {
    slices.push({ number: passed + index, nearDistance: index * SLICE_LENGTH - offset });
  }

  return slices;
}

/**
 * How tall a torch's flame stands, about 1. It steps a dozen times a second.
 * `calm`, for people who ask for less motion, holds it still.
 */
export function flameHeight(number: number, seconds: number, calm: boolean): number {
  return calm ? 1 : 0.82 + hashOf(number, 100 + Math.floor(seconds * 12)) * 0.36;
}

/** A spark drifting up the corridor, in world units. */
export interface Ember {
  x: number;
  distance: number;
  /** Height above the floor. */
  up: number;
  /** 0 to 1: how big and bright it is. */
  size: number;
}

const EMBER_COUNT = 18;
/** Embers live this far ahead of the hero's line. */
const EMBER_REACH = 28;

/**
 * The embers at a moment. They stay by the walls, out of the way of the game,
 * scroll with the corridor and rise slowly. There are none under `calm`.
 */
export function embersAt(scrollDistance: number, seconds: number, calm: boolean): Ember[] {
  if (calm) {
    return [];
  }

  return Array.from({ length: EMBER_COUNT }, (_unused, index) => {
    const along = hashOf(index, 11) * EMBER_REACH - scrollDistance;
    const rise = hashOf(index, 12) * 2 + seconds * (0.15 + hashOf(index, 13) * 0.25);
    const side = index % 2 === 0 ? -1 : 1;

    return {
      x: side * (0.72 + hashOf(index, 14) * 0.36),
      distance: ((along % EMBER_REACH) + EMBER_REACH) % EMBER_REACH,
      up: (rise % 2) + 0.1,
      size: hashOf(index, 15),
    };
  });
}
