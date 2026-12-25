/**
 * The Bulwark, a mid-run boss: a wall of a demon behind a shield that grows back,
 * which sends rows of shots across the corridor. It asks the player to find the
 * gap in each row.
 */
import { TIME_TOLERANCE_SECONDS } from '../world';
import { attack, bossStateOf, rowWithGap, walkAsBoss, type AttackPattern } from './bossShared';
import type { Demon, DemonMoment, DemonType } from './shared';

/** The shield's strength, as a part of the Bulwark's full health. */
export const BULWARK_SHIELD_SHARE = 0.35;
/** From the shield breaking until it is whole again. */
export const SHIELD_REGROW_SECONDS = 8;

const ROWS: AttackPattern = {
  secondsBetween: () => 3.5,
  windUpSeconds: 1,
  chooseLanes: (_demon, moment) => rowWithGap(moment.heroX, moment.random),
};

/** What is left of the Bulwark's shield; 0 while broken. Drawing asks too. */
export function bulwarkShieldLeft(demon: Readonly<Demon>): number {
  return demon.shieldHealth ?? demon.fullHealth * BULWARK_SHIELD_SHARE;
}

/** Runs a broken shield's clock and, when it is up, makes the shield whole. */
function regrowShield(demon: Demon, moment: Readonly<DemonMoment>): void {
  if (bulwarkShieldLeft(demon) > 0) {
    return;
  }

  const boss = bossStateOf(demon);
  boss.secondsToRegrow = (boss.secondsToRegrow ?? SHIELD_REGROW_SECONDS) - moment.secondsPassed;
  if (boss.secondsToRegrow <= TIME_TOLERANCE_SECONDS) {
    delete boss.secondsToRegrow;
    delete demon.shieldHealth;
  }
}

export const BULWARK: DemonType = {
  radius: 0.45,
  health: 880,
  speed: 3.5,
  hurt: 45,
  bones: 30,
  boss: { name: 'The Bulwark', isFinal: false },
  pushResistance: 1,
  windUpSeconds: ROWS.windUpSeconds,
  walk: walkAsBoss,
  stopsShots: (demon) => bulwarkShieldLeft(demon) > 0,
  // As for a shield bearer, what is left of the hit that breaks it is lost.
  takeHit: (demon, damage) => {
    const shield = bulwarkShieldLeft(demon);
    if (shield <= 0) {
      return damage;
    }
    demon.shieldHealth = Math.max(0, shield - damage);
    return 0;
  },
  act: (demon, moment) => {
    regrowShield(demon, moment);
    return { shots: attack(demon, moment, ROWS) };
  },
};
