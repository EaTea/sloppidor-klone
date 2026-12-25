/**
 * The scattergun: a volley of pellets that fan out sideways and die not quite
 * halfway down the corridor. All of them hit a demon that is right in front, so it
 * is devastating close up and weak far off.
 *
 *              \   |   /     <- pellets have spread and vanish here
 *               \  |  /
 *                \ | /
 *                 \|/        <- close together: every pellet hits one demon
 *                  H
 */
import { SHOT_START_DISTANCE } from '../world';
import { createRow, flyToEnd, hasReachedEnd, type Shot, type Weapon } from './shared';

/** How far a pellet flies. */
export const SCATTER_RANGE = 18;
/** How far either side of straight ahead the outermost pellet ends up. */
const FAN_HALF_WIDTH = 0.5;
/** Sideways gap between pellets as they leave the barrel. */
const MUZZLE_SPACING = 0.02;
/** How far each pellet pushes a demon back (the special upgrade). */
export const KNOCK_BACK = 0.15;
/** One pellet's worth against a gate: small, but there are many, and late. */
const PELLET_GATE_STRENGTH = 2;

/** Fans a row of pellets out so that the outermost end `FAN_HALF_WIDTH` out. */
function createPellets(...[stats, heroX]: Parameters<Weapon['createVolley']>): Shot[] {
  const pellets = createRow('scattergun', stats, heroX, MUZZLE_SPACING);
  const middleIndex = (pellets.length - 1) / 2;

  return pellets.map((pellet, index) => {
    // -1 for the leftmost pellet, 1 for the rightmost.
    const side = middleIndex === 0 ? 0 : (index - middleIndex) / middleIndex;

    return {
      ...pellet,
      drift: (side * FAN_HALF_WIDTH) / (SCATTER_RANGE - SHOT_START_DISTANCE),
      endDistance: SCATTER_RANGE,
      gateStrength: PELLET_GATE_STRENGTH,
    };
  });
}

export const SCATTERGUN: Weapon = {
  name: 'Scattergun',
  baseStats: {
    damage: 12,
    shotsPerSecond: 2.1,
    shotsPerVolley: 6,
    pierce: 0,
    shotSpeed: 36,
  },
  upgrades: {
    damage: {
      baseAmount: 3, amountPerLevel: 1, maxLevel: 4,
      lowest: 4, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 0.8, highest: 4.5, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 2, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 16, one: 'pellet', many: 'pellets',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 3, one: 'pierce', many: 'pierce',
    },
  },
  shotsLabel: 'Pellets',
  specialLabel: 'Pierce',
  specialText: (stats) => String(stats.pierce),
  createVolley: createPellets,
  shotBehaviour: { move: flyToEnd, hasExpired: hasReachedEnd },
  special: {
    name: 'Knockback',
    arm: (shot) => [{ ...shot, form: 'knocking' }],
    behaviours: {
      knocking: { move: flyToEnd, hasExpired: hasReachedEnd, pushBack: KNOCK_BACK },
    },
  },
};
