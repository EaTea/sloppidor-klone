/**
 * The shield bearer: walks behind a tower shield that takes every hit and stops
 * every shot that strikes it, so the demons behind are safe until it breaks.
 * Bursts and jumps reach those demons by other ways, and wear the shield down
 * like any hit.
 */
import { walkStraight, type Demon, type DemonType } from './shared';

/** The shield's strength, as a part of the demon's full health. */
export const SHIELD_SHARE = 1.2;

/** What is left of a shield bearer's shield; 0 once broken. Drawing asks too. */
export function shieldLeft(demon: Readonly<Demon>): number {
  return demon.shieldHealth ?? demon.fullHealth * SHIELD_SHARE;
}

export const SHIELD_BEARER: DemonType = {
  radius: 0.17,
  health: 30,
  speed: 3.8,
  hurt: 12,
  bones: 3,
  walk: walkStraight,
  stopsShots: (demon) => shieldLeft(demon) > 0,
  // What is left over from the hit that breaks the shield is lost with it.
  takeHit: (demon, damage) => {
    const shield = shieldLeft(demon);
    if (shield <= 0) {
      return damage;
    }

    demon.shieldHealth = Math.max(0, shield - damage);
    return 0;
  },
};
