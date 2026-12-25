/**
 * The weapon of a run, which may be given in the page address
 * (`?weapon=lance`) to try a weapon by itself, with no loadout's perk or drawback.
 */
import { WEAPONS, type WeaponKind } from './rules/weapons';

/**
 * Reads the weapon from the address's query part. Returns null if there is none
 * or the name is not a weapon's, leaving the caller to use its default. Called
 * by src/main.ts when it makes a run.
 */
export function parseWeapon(query: string): WeaponKind | null {
  const name = new URLSearchParams(query).get('weapon');

  // `hasOwn`, so that names such as "toString" are not mistaken for weapons.
  return name !== null && Object.hasOwn(WEAPONS, name) ? (name as WeaponKind) : null;
}
