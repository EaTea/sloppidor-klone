/**
 * The grave sickle: thrown straight out to a set range, where it turns and flies
 * back to the hero, cutting on both legs. On the way back it homes on where the
 * hero stands NOW, so sliding sideways sweeps it across the demons.
 *
 *     distance
 *        ^        o   turn: x as thrown, cut list and pierce start afresh
 *      range      |\
 *        |        | \        <- flies back: x moves steadily from where it
 *        |   out  |  \  back    turned to where the hero is by now
 *        |        |   \
 *        0 -------A----H-->  x
 *              thrown   the hero now: the sickle is gone when it gets here
 *
 * It flies in three phases, told apart by the shot's own fields:
 *
 *     out --(at range)--> turned (waits one step, or longer for Harvest moon)
 *                                      --> back --(at the hero)--> gone
 *
 * It passes through a few demons on each leg. A shield, an unfinished gate or
 * its last pierce ends it wherever it is, as for every shot, so one stopped on
 * the way out never comes back. (A run may let shots through gates: see hits.ts.)
 */
import { HERO_MAX_X, TIME_TOLERANCE_SECONDS, clamp } from '../world';
import { createRow, type Shot, type ShotBehaviour, type Weapon } from './shared';

/**
 * How far out a sickle turns. Bosses stand at 15, so it must be more. At 16,
 * taking a sickle from a gate lost the simple bot about ten runs in a hundred.
 */
export const SICKLE_RANGE = 20;
/** Sideways gap between the sickles of one volley. */
const SICKLE_SPACING = 0.22;
/** How long a sickle with the special upgrade circles at the turn. */
export const HARVEST_SECONDS = 0.6;
/** A sickle is slightly wider than a bolt, and wider still with the special. */
const SICKLE_CONTACT_MARGIN = 0.06;
const HARVEST_CONTACT_MARGIN = 0.16;
/** A sickle gets no farther than its range, so it meets gates late. */
const SICKLE_GATE_STRENGTH = 5;

/**
 * One sickle for each of the volley's shots, side by side. Near a wall the whole
 * row moves inwards, so that all start inside the corridor. Called through
 * `Weapon.createVolley` when the hero fires.
 */
function createSickles(...[stats, heroX]: Parameters<Weapon['createVolley']>): Shot[] {
  const farthestMiddle = HERO_MAX_X - ((stats.shotsPerVolley - 1) / 2) * SICKLE_SPACING;
  const middleX = clamp(heroX, -farthestMiddle, farthestMiddle);

  return createRow('graveSickle', stats, middleX, SICKLE_SPACING).map((sickle) => ({
    ...sickle,
    endDistance: SICKLE_RANGE,
    piercesPerLeg: stats.pierce,
    gateStrength: SICKLE_GATE_STRENGTH,
  }));
}

/**
 * Turns a sickle for home: what it cut on the way out can be cut again, and it
 * has its whole pierce once more. A gate it went through can be strengthened
 * again, but costs it no more damage. Called by `flyOutAndBack`, once a sickle.
 */
function turnBack(sickle: Shot): void {
  sickle.isReturning = true;
  sickle.hitDemonIds = [];
  sickle.piercesLeft = sickle.piercesPerLeg!;
  delete sickle.passedGates;
}

/**
 * The move hook of a sickle (see the diagrams at the top). Going out, it stops
 * exactly at its range for that step. From the next step it circles there for
 * as long as `secondsLeft` lasts, if it has any, then flies back. Coming back,
 * each step covers the same share of the way sideways as of the way down the
 * corridor, so it gets to the hero's line just where the hero stands, however
 * long the steps. The hero and the sickle are both inside the walls, so
 * everywhere between them is too.
 * It also notes its `drift`, the sideways movement for each unit flown, which
 * its trail leans by (drawing/shots.ts).
 */
function flyOutAndBack(sickle: Shot, secondsPassed: number, heroX: number): void {
  const advance = sickle.speed * secondsPassed;

  if (!sickle.isReturning) {
    if (sickle.distance < sickle.endDistance!) {
      sickle.distance = Math.min(sickle.endDistance!, sickle.distance + advance);
      return;
    }
    if ((sickle.secondsLeft ?? 0) > TIME_TOLERANCE_SECONDS) {
      sickle.secondsLeft! -= secondsPassed;
      return;
    }
    turnBack(sickle);
  }

  const distance = Math.max(0, sickle.distance - advance);
  const shareOfWayHome = (sickle.distance - distance) / sickle.distance;

  const xBefore = sickle.x;

  sickle.x += (heroX - sickle.x) * shareOfWayHome;
  sickle.drift = (sickle.x - xBefore) / (distance - sickle.distance);
  sickle.distance = distance;
}

/** True once a sickle is back at the hero's line. Asked by hits.ts every step. */
function isHome(sickle: Readonly<Shot>): boolean {
  return sickle.isReturning === true && sickle.distance <= 0;
}

const SICKLE_FLIGHT: ShotBehaviour = {
  move: flyOutAndBack,
  hasExpired: isHome,
  contactMargin: SICKLE_CONTACT_MARGIN,
};

export const GRAVE_SICKLE: Weapon = {
  name: 'Grave sickle',
  baseStats: {
    damage: 22,
    shotsPerSecond: 1.6,
    shotsPerVolley: 2,
    pierce: 3,
    shotSpeed: 30,
  },
  upgrades: {
    damage: {
      baseAmount: 8, amountPerLevel: 2, maxLevel: 4,
      lowest: 11, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 0.7, highest: 3.6, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 5, one: 'sickle', many: 'sickles',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 6, one: 'pierce', many: 'pierce',
    },
  },
  shotsLabel: 'Sickles',
  specialLabel: 'Pierce',
  specialText: (stats) => String(stats.pierce),
  createVolley: createSickles,
  shotBehaviour: SICKLE_FLIGHT,
  special: {
    name: 'Harvest moon',
    arm: (sickle) => [{ ...sickle, form: 'harvesting', secondsLeft: HARVEST_SECONDS }],
    behaviours: {
      harvesting: { ...SICKLE_FLIGHT, contactMargin: HARVEST_CONTACT_MARGIN },
    },
  },
};
