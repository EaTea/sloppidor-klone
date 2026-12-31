/**
 * Weapons are data (their numbers and upgrades) plus small functions: what one
 * volley looks like, and how its shots behave. `WEAPONS` is the list; game.ts
 * and hits.ts only ever go through the hooks, so a new weapon is written in its
 * own file in `weapons/` and added here.
 *
 *   each step:  move --> meet what is in the way --> used up or expired?
 *                              |                              |
 *                    demon: damage, pierce,        struckOnEnd (e.g. a burst)
 *                    alsoStruck (e.g. a jump)
 *                    unfinished gate: absorb, or let through weakened
 *
 * A weapon's special upgrade turns its shots into other FORMS of shot, with
 * hooks of their own, which may make new shots (split bolts, burning ground),
 * push a demon back, finish off a weak one or burst after the last hit.
 *
 * The hooks only CHOOSE which demons a shot hits. hits.ts does the hitting, so
 * that the shared rules hold for every weapon: nearest obstacle first, a demon
 * hit at most once by one shot, unfinished gates absorb shots and shield what is
 * behind them (unless the run's shots go through, see hits.ts), and each kill is
 * reported once. A hook cannot make a jump or the edge of a burst weaker.
 */
import type { RandomSource } from './random';
import { BONE_SLING } from './weapons/boneSling';
import { CHAIN_BOLT } from './weapons/chainBolt';
import { CROSSBOW } from './weapons/crossbow';
import { FIRE_FLASK } from './weapons/fireFlask';
import { FUNERAL_BELL } from './weapons/funeralBell';
import { GRAVE_SICKLE } from './weapons/graveSickle';
import { LANCE } from './weapons/lance';
import { SCATTERGUN } from './weapons/scattergun';
import type { Shot, ShotBehaviour, Weapon, WeaponKind, WeaponStats } from './weapons/shared';

export { BURST_STRETCH, canBeHit, PLAIN_BOLT } from './weapons/shared';
export type {
  Shot,
  ShotBehaviour,
  ShotForm,
  UpgradeSizes,
  Weapon,
  WeaponKind,
  WeaponSpecial,
  WeaponStatKind,
  WeaponStats,
  WeaponUpgrade,
} from './weapons/shared';

/** Every weapon in the game, by name. */
export const WEAPONS: Record<WeaponKind, Weapon> = {
  crossbow: CROSSBOW,
  scattergun: SCATTERGUN,
  lance: LANCE,
  fireFlask: FIRE_FLASK,
  chainBolt: CHAIN_BOLT,
  graveSickle: GRAVE_SICKLE,
  funeralBell: FUNERAL_BELL,
  boneSling: BONE_SLING,
};

/**
 * The shots of one volley of a weapon, changed by its special upgrade if the run
 * has it. `random` is drawn from only by weapons that leave their aim to chance.
 * Called by game.ts when the weapon fires.
 */
export function createVolley(
  kind: WeaponKind,
  hasSpecial: boolean,
  stats: Readonly<WeaponStats>,
  heroX: number,
  random: RandomSource,
): Shot[] {
  const shots = WEAPONS[kind].createVolley(stats, heroX, random);

  return hasSpecial ? shots.flatMap(WEAPONS[kind].special.arm) : shots;
}

/** The behaviour a shot follows. Called by game.ts for every shot every step. */
export function behaviourOf(shot: Readonly<Shot>): ShotBehaviour {
  const { shotBehaviour, special } = WEAPONS[shot.weapon];

  return (shot.form && special.behaviours[shot.form]) || shotBehaviour;
}
