/** The crossbow: steady single bolts, the weapon a run starts with. */
import { FAR_DISTANCE } from '../world';
import { createRow, flyToEnd, hasReachedEnd, PLAIN_BOLT, type Shot, type Weapon } from './shared';

/** Each half's damage, as a part of the bolt's. */
export const SPLINTER_DAMAGE = 0.5;
/** Sideways movement of each half of a split bolt, per unit of distance. */
export const SPLIT_DRIFT = 0.07;

/**
 * The two halves a bolt breaks into on the first demon it hits, angling out to
 * either side from there. They neither pierce nor split again.
 */
function splitInTwo(...[bolt, struck]: Parameters<NonNullable<typeof PLAIN_BOLT.shotsOnStrike>>): Shot[] {
  // A piercing bolt goes on, but only its first demon splits it.
  if (bolt.hitDemonIds.length > 1) {
    return [];
  }

  return [-SPLIT_DRIFT, SPLIT_DRIFT].map((drift) => ({
    ...bolt,
    form: 'splinter',
    damage: bolt.damage * SPLINTER_DAMAGE,
    distance: struck.distance,
    drift,
    endDistance: FAR_DISTANCE,
    piercesLeft: 0,
    hitDemonIds: [...bolt.hitDemonIds],
  }));
}

export const CROSSBOW: Weapon = {
  name: 'Crossbow',
  baseStats: {
    damage: 10,
    shotsPerSecond: 4.5,
    shotsPerVolley: 1,
    pierce: 0,
    shotSpeed: 42,
  },
  upgrades: {
    damage: {
      baseAmount: 3, amountPerLevel: 1, maxLevel: 4,
      lowest: 5, highest: Infinity, one: 'damage', many: 'damage',
    },
    // The amount is a percentage of the present rate.
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 2, highest: 16, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 9, one: 'shot', many: 'shots',
    },
    pierce: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 0, highest: 6, one: 'pierce', many: 'pierce',
    },
  },
  shotsLabel: 'Shots',
  specialLabel: 'Pierce',
  specialText: (stats) => String(stats.pierce),
  createVolley: (stats, heroX) => createRow('crossbow', stats, heroX),
  shotBehaviour: PLAIN_BOLT,
  special: {
    name: 'Split bolts',
    arm: (shot) => [{ ...shot, form: 'splitting' }],
    behaviours: {
      splitting: { ...PLAIN_BOLT, shotsOnStrike: splitInTwo },
      splinter: { move: flyToEnd, hasExpired: hasReachedEnd },
    },
  },
};
