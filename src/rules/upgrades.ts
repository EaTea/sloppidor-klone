/**
 * What gates hand out. The sizes and limits of the weapon upgrades belong to
 * each weapon (see weapons/); this file says when one is worth offering and what
 * taking it does, and holds health, which is the hero's own. gates.ts decides
 * which to offer.
 *
 * A run's progress is kept apart from any one weapon, as the gates it has taken
 * (kind, level and curse, not amounts), so that another weapon can be given the
 * same progress in its own sizes:
 *
 *     weapon's base stats + every gate taken, in order
 *
 * The stats held are always exactly that sum, so swapping away and back loses
 * nothing and multiplies nothing. A weapon gate adds two gates to that list, one of
 * damage and one of fire rate, or a second of damage if the new weapon already
 * fires as fast as it can (each up to level 2 if shot). One alone was too
 * little: a new weapon has to make up for the upgrades that were picked to suit
 * the old one, and for its special, so refusing every swap was the best play.
 */
import type { RunModifiers } from './loadouts';
import { WEAPONS, type UpgradeSizes, type WeaponKind, type WeaponStats } from './weapons';
import type { WeaponStatKind } from './weapons';
import { clamp } from './world';

/** One weapon-upgrade gate as it was taken. */
export interface TakenUpgrade {
  kind: WeaponStatKind;
  level: number;
  isCursed: boolean;
}

/** The weapon a run holds, and what the run has gathered for its weapons. */
export interface Arsenal {
  kind: WeaponKind;
  stats: WeaponStats;
  /** Every weapon-upgrade gate taken, in order. */
  taken: TakenUpgrade[];
  /** True once a special gate is taken: whatever weapon is held then has its special. */
  hasSpecial: boolean;
}

/** The parts of a run that upgrades read and change. A `GameState` has them. */
export interface UpgradableRun {
  hero: { health: number };
  modifiers: Readonly<Pick<RunModifiers, 'maxHealth'>>;
  weapon: Arsenal;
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

/** A cursed gate offers a penalty until it has been strengthened this far. */
const CURSE_LIFTS_AT_LEVEL = 2;

const HEALTH_SIZES: UpgradeSizes = { baseAmount: 15, amountPerLevel: 5, maxLevel: 4 };

/**
 * Health is not offered to a hero missing less than this much of their maximum:
 * it would be wasted.
 */
const LEAST_HEALTH_MISSING_TO_HEAL = 15;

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

/**
 * What a gate of a kind at a level offers a weapon; negative while it is under a
 * curse. Every level is an improvement: a penalty shrinks until the curse lifts,
 * then turns into the full offer for that level (damage: -3, -2, +5, +6, +7).
 */
export function amountAtLevel(
  weapon: WeaponKind,
  kind: UpgradeKind,
  level: number,
  isCursed: boolean,
): number {
  const { baseAmount, amountPerLevel } = upgradeSizes(weapon, kind);
  const gainedAmount = amountPerLevel * level;

  if (isCursed && level < CURSE_LIFTS_AT_LEVEL) {
    return -(baseAmount - gainedAmount);
  }
  return baseAmount + gainedAmount;
}

/** False when the run has no use for a kind: unsuited, or already at the limit. */
export function isUseful(run: Readonly<UpgradableRun>, kind: UpgradeKind): boolean {
  if (kind === 'health') {
    return run.hero.health <= run.modifiers.maxHealth - LEAST_HEALTH_MISSING_TO_HEAL;
  }
  const upgrade = WEAPONS[run.weapon.kind].upgrades[kind];

  return upgrade !== undefined && run.weapon.stats[STAT_OF[kind]] < upgrade.highest;
}

/**
 * Changes a weapon's stats by `amount`, which is negative for a cursed gate and,
 * for fire rate, a percentage of the present rate. A stat stays within its
 * weapon's limits, but a limit never moves it the other way: a penalty cannot
 * raise a stat that is already under the floor.
 */
function applyToStats(
  weapon: WeaponKind,
  stats: WeaponStats,
  kind: WeaponStatKind,
  amount: number,
): void {
  const upgrade = WEAPONS[weapon].upgrades[kind];
  if (!upgrade) {
    return;
  }

  const stat = STAT_OF[kind];
  const current = stats[stat];
  const changed = kind === 'fireRate' ? current * (1 + amount / 100) : current + amount;

  stats[stat] = clamp(
    changed,
    Math.min(current, upgrade.lowest),
    Math.max(current, upgrade.highest),
  );
}

/** Changes the run's health or held weapon by `amount` (see `applyToStats`). */
export function applyUpgrade(run: UpgradableRun, kind: UpgradeKind, amount: number): void {
  if (kind === 'health') {
    run.hero.health = Math.min(run.modifiers.maxHealth, run.hero.health + amount);
    return;
  }
  applyToStats(run.weapon.kind, run.weapon.stats, kind, amount);
}

/**
 * Takes an upgrade gate: applies it, and remembers a weapon's upgrade so that a
 * later weapon gets it too. Called by gates.ts.
 */
export function takeUpgrade(
  run: UpgradableRun,
  kind: UpgradeKind,
  level: number,
  isCursed: boolean,
): void {
  applyUpgrade(run, kind, amountAtLevel(run.weapon.kind, kind, level, isCursed));
  if (kind !== 'health') {
    run.weapon.taken.push({ kind, level, isCursed });
  }
}

/** What a weapon's stats come to with the given gates taken, in its own sizes. */
function statsAfter(taken: readonly TakenUpgrade[], weapon: WeaponKind): WeaponStats {
  const stats = { ...WEAPONS[weapon].baseStats };

  for (const { kind, level, isCursed } of taken) {
    applyToStats(weapon, stats, kind, amountAtLevel(weapon, kind, level, isCursed));
  }
  return stats;
}

/** The upgrade a weapon gate brings besides damage: see the top of this file. */
export type SecondBonus = 'fireRate' | 'damage';

/**
 * Which second upgrade is of use to a weapon that this run would swap to. Called
 * by gates.ts when it makes a weapon gate, so that the gate can say so.
 */
export function chooseSecondBonus(run: Readonly<UpgradableRun>, weapon: WeaponKind): SecondBonus {
  const { shotsPerSecond } = statsAfter(run.weapon.taken, weapon);
  const { fireRate } = WEAPONS[weapon].upgrades;

  return fireRate && shotsPerSecond < fireRate.highest ? 'fireRate' : 'damage';
}

/**
 * Puts another weapon in the hero's hands, with the run's progress worked out in
 * its sizes and limits, then gives it the weapon gate's own two upgrades at the
 * level the gate reached. A run that has a special keeps it, as the new weapon's
 * own. Called by gates.ts.
 */
export function swapWeapon(
  run: UpgradableRun,
  weapon: WeaponKind,
  level: number,
  secondBonus: SecondBonus = 'fireRate',
): void {
  run.weapon.stats = statsAfter(run.weapon.taken, weapon);
  run.weapon.kind = weapon;
  takeUpgrade(run, 'damage', level, false);
  takeUpgrade(run, secondBonus, level, false);
}
