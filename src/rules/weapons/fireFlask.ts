/**
 * The fire flask: thrown straight ahead, it bursts on the first demon it meets,
 * or against an unfinished gate that stops it, and hurts everything close by. It
 * goes where the hero stands and never picks a target: one that did was hard to
 * read on a phone, because the flask kept landing somewhere other than ahead.
 *
 *                      o   o
 *       H ------------> X  o      <- all of these are hurt
 *                      o
 *
 * The burst is an ellipse on the floor: `burstRadius` across, and longer along
 * the corridor, which is how the floor's units work out on screen.
 */
import type { Demon } from '../demons';
import { HERO_MAX_X, clamp } from '../world';
import {
  caughtInEllipse,
  createRow,
  flyToEnd,
  hasReachedEnd,
  type Shot,
  type ShotBehaviour,
  type Weapon,
} from './shared';

/** A flask that has met nothing bursts here. */
export const FLASK_RANGE = 30;
/** Sideways gap between the flasks of one volley. */
const FLASK_SPACING = 0.28;
/** Burst radius at first, and what each upgrade adds. */
const BASE_BURST_RADIUS = 0.28;
const BURST_RADIUS_PER_UPGRADE = 0.07;
/** How long burning ground lasts (the special upgrade). */
export const BURNING_SECONDS = 1;
const FLASK_GATE_STRENGTH = 3.5;
/** Half a flask's width beyond a bolt's: one that brushes a demon goes off. */
const FLASK_CONTACT_MARGIN = 0.05;

/**
 * One flask for each of the volley's shots, side by side. Near a wall the whole
 * row moves inwards, so that the flasks keep apart.
 */
function createFlasks(...[stats, heroX]: Parameters<Weapon['createVolley']>): Shot[] {
  const farthestMiddle = HERO_MAX_X - ((stats.shotsPerVolley - 1) / 2) * FLASK_SPACING;
  const middleX = clamp(heroX, -farthestMiddle, farthestMiddle);

  return createRow('fireFlask', stats, middleX, FLASK_SPACING).map((flask) => ({
    ...flask,
    piercesLeft: 0,
    endDistance: FLASK_RANGE,
    burstRadius: BASE_BURST_RADIUS + BURST_RADIUS_PER_UPGRADE * stats.pierce,
    gateStrength: FLASK_GATE_STRENGTH,
  }));
}

/** The demons inside the burst. */
function caughtInBurst(shot: Readonly<Shot>, targets: readonly Demon[]): Demon[] {
  return caughtInEllipse(shot, shot.burstRadius!, targets);
}

/** A flask in flight: whatever it meets first ends it, and it bursts there. */
const FLASK_FLIGHT: ShotBehaviour = {
  move: flyToEnd,
  hasExpired: hasReachedEnd,
  struckOnEnd: caughtInBurst,
  contactMargin: FLASK_CONTACT_MARGIN,
};

/**
 * The ground left burning where a flask burst: a shot that stays put. It takes
 * over the flask's list of demons hit, so only newcomers are burnt.
 */
function burningGround(flask: Readonly<Shot>): Shot[] {
  return [
    {
      ...flask,
      form: 'patch',
      speed: 0,
      secondsLeft: BURNING_SECONDS,
      hitDemonIds: [...flask.hitDemonIds],
    },
  ];
}

const BURNING: ShotBehaviour = {
  move: (patch, secondsPassed) => {
    patch.secondsLeft! -= secondsPassed;
  },
  hasExpired: (patch) => patch.secondsLeft! <= 0,
  scorches: caughtInBurst,
};

export const FIRE_FLASK: Weapon = {
  name: 'Fire flask',
  baseStats: {
    damage: 20,
    shotsPerSecond: 2.2,
    shotsPerVolley: 1,
    pierce: 0,
    shotSpeed: 36,
  },
  upgrades: {
    damage: {
      baseAmount: 6, amountPerLevel: 2, maxLevel: 4,
      lowest: 9, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 0.7, highest: 3.9, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 5, one: 'flask', many: 'flasks',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 5, one: 'burst size', many: 'burst size',
    },
  },
  shotsLabel: 'Flasks',
  specialLabel: 'Burst',
  specialText: (stats) => String(1 + stats.pierce),
  createVolley: createFlasks,
  shotBehaviour: FLASK_FLIGHT,
  special: {
    name: 'Burning ground',
    arm: (shot) => [{ ...shot, form: 'kindling' }],
    behaviours: {
      kindling: { ...FLASK_FLIGHT, shotsOnEnd: burningGround },
      patch: BURNING,
    },
  },
};
