/**
 * Weapons are data (their numbers) plus a small behaviour function (what one
 * volley looks like). A weapon whose shots fly straight and hit what they meet
 * is just a new entry in `WEAPONS`. Shots that behave differently in flight or
 * on hitting need more than this; PLAN.md makes room for them in milestone 2.
 */
import { SHOT_SPACING, SHOT_START_DISTANCE } from './world';

/** The numbers of a weapon. Upgrades change a run's own copy of these. */
export interface WeaponStats {
  damage: number;
  shotsPerSecond: number;
  /** How many shots leave side by side each time the weapon fires. */
  shotsPerVolley: number;
  /** How many targets a shot passes through before it stops at the next one. */
  pierce: number;
  /** World units a second. */
  shotSpeed: number;
}

/** One shot in flight. */
export interface Shot {
  x: number;
  distance: number;
  speed: number;
  damage: number;
  piercesLeft: number;
  /** Demons already hit, so that a piercing shot hits each only once. */
  hitDemonIds: number[];
}

/** Everything that makes one kind of weapon what it is. */
export interface Weapon {
  /** The stats a run starts with. Copied, never changed in place. */
  baseStats: Readonly<WeaponStats>;
  /** Makes the shots of one volley, fired by a hero standing at `heroX`. */
  createVolley: (stats: Readonly<WeaponStats>, heroX: number) => Shot[];
}

/**
 * A volley of straight shots, side by side and centred on the hero. The
 * crossbow's behaviour; upgrades that add shots widen the row.
 */
function createStraightVolley(stats: Readonly<WeaponStats>, heroX: number): Shot[] {
  const middleIndex = (stats.shotsPerVolley - 1) / 2;

  return Array.from({ length: stats.shotsPerVolley }, (_unused, index) => ({
    x: heroX + (index - middleIndex) * SHOT_SPACING,
    distance: SHOT_START_DISTANCE,
    speed: stats.shotSpeed,
    damage: stats.damage,
    piercesLeft: stats.pierce,
    hitDemonIds: [],
  }));
}

/** Every weapon in the game, by name. */
export const WEAPONS = {
  crossbow: {
    baseStats: {
      damage: 10,
      shotsPerSecond: 4.5,
      shotsPerVolley: 1,
      pierce: 0,
      shotSpeed: 42,
    },
    createVolley: createStraightVolley,
  },
} satisfies Record<string, Weapon>;

/** The name of a weapon in `WEAPONS`. */
export type WeaponKind = keyof typeof WEAPONS;
