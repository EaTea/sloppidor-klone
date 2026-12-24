/**
 * What gates hand out. The sizes and limits of the weapon upgrades belong to
 * each weapon (see weapons/); this file says when one is worth offering and what
 * taking it does, and holds health, which is the hero's own. gates.ts decides
 * which to offer and how big.
 */
import { WEAPONS, type UpgradeSizes, type WeaponKind, type WeaponStats } from './weapons';
import type { WeaponStatKind } from './weapons';
import { HERO_MAX_HEALTH, clamp } from './world';

/** The parts of a run that upgrades read and change. A `GameState` has them. */
export interface UpgradableRun {
  hero: { health: number };
  weapon: { kind: WeaponKind; stats: WeaponStats };
}

export type UpgradeKind = WeaponStatKind | 'health';

/** Every kind, in the order gates choose from. */
export const UPGRADE_KINDS: readonly UpgradeKind[] = [
  'damage',
  'fireRate',
  'shots',
  'pierce',
  'health',
];

/** The kinds a gate may start out offering as a penalty instead. */
const CURSABLE_KINDS: readonly UpgradeKind[] = ['damage', 'fireRate'];

/** The stat each weapon upgrade changes. */
const STAT_OF: Record<WeaponStatKind, keyof WeaponStats> = {
  damage: 'damage',
  fireRate: 'shotsPerSecond',
  shots: 'shotsPerVolley',
  pierce: 'pierce',
};

const HEALTH_SIZES: UpgradeSizes = { baseAmount: 15, amountPerLevel: 5, maxLevel: 4 };

/** Health is not offered to a hero with more than this: it would be wasted. */
const MOST_HEALTH_WORTH_HEALING = 85;

/** Offered when a weapon has no use for a kind: nothing, with no levels to gain. */
const NO_SIZES: UpgradeSizes = { baseAmount: 0, amountPerLevel: 0, maxLevel: 0 };

/** True if a gate may offer this kind as a penalty. */
export function canBeCursed(kind: UpgradeKind): boolean {
  return CURSABLE_KINDS.includes(kind);
}

/** How big the offers of a kind are for a weapon. */
export function upgradeSizes(weapon: WeaponKind, kind: UpgradeKind): UpgradeSizes {
  if (kind === 'health') {
    return HEALTH_SIZES;
  }
  return WEAPONS[weapon].upgrades[kind] ?? NO_SIZES;
}

/** False when the run has no use for a kind: unsuited, or already at the limit. */
export function isUseful(run: Readonly<UpgradableRun>, kind: UpgradeKind): boolean {
  if (kind === 'health') {
    return run.hero.health <= MOST_HEALTH_WORTH_HEALING;
  }
  const upgrade = WEAPONS[run.weapon.kind].upgrades[kind];

  return upgrade !== undefined && run.weapon.stats[STAT_OF[kind]] < upgrade.highest;
}

/**
 * Changes the run by `amount`, which is negative for a cursed gate and, for fire
 * rate, a percentage of the present rate. A stat stays within its weapon's
 * limits, but a limit never moves it the other way: a penalty cannot raise a
 * stat that is already under the floor.
 */
export function applyUpgrade(run: UpgradableRun, kind: UpgradeKind, amount: number): void {
  if (kind === 'health') {
    run.hero.health = Math.min(HERO_MAX_HEALTH, run.hero.health + amount);
    return;
  }
  const upgrade = WEAPONS[run.weapon.kind].upgrades[kind];
  if (!upgrade) {
    return;
  }

  const stat = STAT_OF[kind];
  const current = run.weapon.stats[stat];
  const changed = kind === 'fireRate' ? current * (1 + amount / 100) : current + amount;

  run.weapon.stats[stat] = clamp(
    changed,
    Math.min(current, upgrade.lowest),
    Math.max(current, upgrade.highest),
  );
}
