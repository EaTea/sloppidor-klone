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
 *                    unfinished gate: absorb
 *
 * The hooks only CHOOSE which demons a shot hits. hits.ts does the hitting, so
 * that the shared rules hold for every weapon: nearest obstacle first, a demon
 * hit at most once by one shot, unfinished gates absorb shots and shield what is
 * behind them, and each kill is reported once. All of a shot's hits do the same
 * damage: a hook cannot make a jump or the edge of a burst weaker.
 */
import { CHAIN_BOLT } from './weapons/chainBolt';
import { CROSSBOW } from './weapons/crossbow';
import { FIRE_FLASK } from './weapons/fireFlask';
import { LANCE } from './weapons/lance';
import { SCATTERGUN } from './weapons/scattergun';
import type { Shot, ShotBehaviour, Weapon, WeaponKind } from './weapons/shared';

export { canBeHit, PLAIN_BOLT } from './weapons/shared';
export type {
  Shot,
  ShotBehaviour,
  UpgradeSizes,
  Weapon,
  WeaponKind,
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
};

/** The behaviour a shot follows. Called by game.ts for every shot every step. */
export function behaviourOf(shot: Readonly<Shot>): ShotBehaviour {
  return WEAPONS[shot.weapon].shotBehaviour;
}
