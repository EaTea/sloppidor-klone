/**
 * The lance: slow and heavy, and nothing but an unfinished gate stops it, so it
 * goes through a whole column of demons (one that a gate let through weakened hits
 * only one more, see hits.ts). Pierce upgrades would be useless to it,
 * so it takes none.
 */
import { createRow, PLAIN_BOLT, type Weapon } from './shared';

/** Extra lances fly side by side, far enough apart to widen what they cover. */
const LANCE_SPACING = 0.16;
/** The echo's speed and damage, as parts of the lance's (the special upgrade). */
export const ECHO_SPEED = 0.5;
export const ECHO_DAMAGE = 0.5;
/** A lance fires rarely, so each one counts for several hits on a gate. */
const LANCE_GATE_STRENGTH = 4;

export const LANCE: Weapon = {
  name: 'Lance',
  baseStats: {
    damage: 40,
    shotsPerSecond: 1.2,
    shotsPerVolley: 1,
    pierce: 0,
    shotSpeed: 55,
  },
  upgrades: {
    damage: {
      baseAmount: 9, amountPerLevel: 2, maxLevel: 4,
      lowest: 20, highest: Infinity, one: 'damage', many: 'damage',
    },
    fireRate: {
      baseAmount: 12, amountPerLevel: 4, maxLevel: 4,
      lowest: 0.6, highest: 3.7, one: 'fire rate', many: 'fire rate',
    },
    shots: {
      baseAmount: 1, amountPerLevel: 1, maxLevel: 1,
      lowest: 1, highest: 3, one: 'lance', many: 'lances',
    },
  },
  shotsLabel: 'Lances',
  specialLabel: 'Pierce',
  specialText: () => 'all',
  createVolley: (stats, heroX) =>
    createRow('lance', stats, heroX, LANCE_SPACING).map((shot) => ({
      ...shot,
      piercesLeft: Infinity,
      gateStrength: LANCE_GATE_STRENGTH,
    })),
  shotBehaviour: PLAIN_BOLT,
  special: {
    name: 'Echo lance',
    // The echo is a shot of its own, so it hits again what the lance hit.
    arm: (lance) => [
      lance,
      {
        ...lance,
        form: 'echo',
        speed: lance.speed * ECHO_SPEED,
        damage: lance.damage * ECHO_DAMAGE,
        gateStrength: LANCE_GATE_STRENGTH * ECHO_DAMAGE,
        hitDemonIds: [],
      },
    ],
    behaviours: {},
  },
};
