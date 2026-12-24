/** The crossbow: steady single bolts, the weapon a run starts with. */
import { createRow, PLAIN_BOLT, type Weapon } from './shared';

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
};
