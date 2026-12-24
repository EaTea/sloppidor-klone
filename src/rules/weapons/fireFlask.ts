/**
 * The fire flask: lobbed over the demons at the nearest one ahead, it bursts on
 * the floor where it lands, or against an unfinished gate in the way.
 *
 *          demon now          flask's aim: where the demon will be when it lands
 *             o  ------ walks ------>  X  <····· arc ····· H
 *
 * The burst is an ellipse on the floor: `burstRadius` across, and longer along
 * the corridor, which is how the floor's units work out on screen.
 */
import { DEMONS, type Demon } from '../demons';
import { HERO_MAX_X, SHOT_START_DISTANCE, clamp } from '../world';
import {
  caughtInEllipse,
  createRow,
  flyToEnd,
  hasReachedEnd,
  type Shot,
  type ShotBehaviour,
  type Weapon,
} from './shared';

/** A demon this far to either side of the hero is aimed at. */
export const FLASK_SIDE_REACH = 0.2;
/** Demons farther ahead than this are not aimed at. */
const FLASK_AIM_RANGE = 30;
/** Where a flask lands when there is nothing to aim at. */
export const FLASK_DEFAULT_DISTANCE = 14;
/** The shortest lob, so a demon at the hero's feet is still burst on. */
const SHORTEST_LOB = 0.5;
/** Sideways gap between where the flasks of one volley land. */
const LANDING_SPACING = 0.45;
/** Burst radius at first, and what each upgrade adds. */
const BASE_BURST_RADIUS = 0.28;
const BURST_RADIUS_PER_UPGRADE = 0.07;
/** How long burning ground lasts (the special upgrade). */
export const BURNING_SECONDS = 1;
const FLASK_GATE_STRENGTH = 3.5;

/** The nearest living demon within sideways reach of the hero, if any. */
function findAim(heroX: number, demons: readonly Demon[]): Demon | undefined {
  return demons
    .filter(
      (demon) =>
        demon.health > 0 &&
        demon.distance <= FLASK_AIM_RANGE &&
        Math.abs(demon.x - heroX) <= FLASK_SIDE_REACH,
    )
    .sort((first, second) => first.distance - second.distance)[0];
}

/**
 * Where a flask lands: where the aimed-at demon will have walked to by the time
 * the flask gets there, or the default distance.
 */
function landingPlace(
  heroX: number,
  speed: number,
  demons: readonly Demon[],
): { x: number; distance: number } {
  const demon = findAim(heroX, demons);
  if (!demon) {
    return { x: heroX, distance: FLASK_DEFAULT_DISTANCE };
  }

  // Flask and demon close on each other at the sum of their speeds.
  const flightSeconds = (demon.distance - SHOT_START_DISTANCE) / (speed + DEMONS[demon.kind].speed);
  const distance = SHOT_START_DISTANCE + Math.max(SHORTEST_LOB, speed * flightSeconds);

  return { x: demon.x, distance };
}

/** One flask for each of the volley's shots, landing side by side. */
function createFlasks(...[stats, heroX, demons]: Parameters<Weapon['createVolley']>): Shot[] {
  const aim = landingPlace(heroX, stats.shotSpeed, demons);
  const flasks = createRow('fireFlask', stats, heroX, 0);
  const middleIndex = (flasks.length - 1) / 2;

  return flasks.map((flask, index) => {
    const landingX = clamp(
      aim.x + (index - middleIndex) * LANDING_SPACING,
      -HERO_MAX_X,
      HERO_MAX_X,
    );

    return {
      ...flask,
      piercesLeft: 0,
      drift: (landingX - heroX) / (aim.distance - SHOT_START_DISTANCE),
      endDistance: aim.distance,
      burstRadius: BASE_BURST_RADIUS + BURST_RADIUS_PER_UPGRADE * stats.pierce,
      gateStrength: FLASK_GATE_STRENGTH,
    };
  });
}

/** The demons inside the burst. */
function caughtInBurst(shot: Readonly<Shot>, targets: readonly Demon[]): Demon[] {
  return caughtInEllipse(shot, shot.burstRadius!, targets);
}

/** A flask in flight: over every demon, to burst where it ends. */
const FLASK_FLIGHT: ShotBehaviour = {
  move: flyToEnd,
  hasExpired: hasReachedEnd,
  fliesOverDemons: true,
  struckOnEnd: caughtInBurst,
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
      drift: 0,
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
    shotSpeed: 30,
  },
  upgrades: {
    damage: {
      baseAmount: 5, amountPerLevel: 2, maxLevel: 4,
      lowest: 9, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 0.7, highest: 4.5, one: 'fire rate', many: 'fire rate',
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
