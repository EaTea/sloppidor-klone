/**
 * Upgrades are data (their numbers) plus small behaviour functions (when one is
 * worth offering, and what taking it does). Gates hand them out; gates.ts
 * decides which and how big. A new kind of upgrade is a new entry in `UPGRADES`.
 */
import type { WeaponStats } from './weapons';
import { HERO_MAX_HEALTH, clamp } from './world';

/** The parts of a run that upgrades read and change. A `GameState` has them. */
export interface UpgradableRun {
  hero: { health: number };
  weapon: { stats: WeaponStats };
}

/** Everything that makes one kind of upgrade what it is. */
export interface Upgrade {
  /** What a gate offers before anyone has strengthened it. */
  baseAmount: number;
  /** How much each gate level adds to the offer. */
  amountPerLevel: number;
  /** The most levels a gate can gain. */
  maxLevel: number;
  /** Whether a gate may start out offering this as a penalty instead. */
  canBeCursed: boolean;
  /** False when the run has no use for it: its stat is already at the limit. */
  isUseful: (run: Readonly<UpgradableRun>) => boolean;
  /** Changes the run by `amount`, which is negative for a cursed gate. */
  apply: (run: UpgradableRun, amount: number) => void;
}

/** A penalty never takes damage below this. */
const LOWEST_DAMAGE = 5;

/** Shots a second are kept within these. */
const LOWEST_FIRE_RATE = 2;
const HIGHEST_FIRE_RATE = 16;

const MOST_SHOTS_PER_VOLLEY = 9;
const MOST_PIERCE = 6;

/** Health is not offered to a hero with more than this: it would be wasted. */
const MOST_HEALTH_WORTH_HEALING = 85;

/** Every upgrade in the game, by name. */
export const UPGRADES = {
  damage: {
    baseAmount: 3,
    amountPerLevel: 1,
    maxLevel: 4,
    canBeCursed: true,
    isUseful: () => true,
    apply: (run, amount) => {
      const { stats } = run.weapon;
      stats.damage = Math.max(LOWEST_DAMAGE, stats.damage + amount);
    },
  },
  // The amount is a percentage of the present rate.
  fireRate: {
    baseAmount: 12,
    amountPerLevel: 4,
    maxLevel: 4,
    canBeCursed: true,
    isUseful: (run) => run.weapon.stats.shotsPerSecond < HIGHEST_FIRE_RATE,
    apply: (run, amount) => {
      const { stats } = run.weapon;
      const changed = stats.shotsPerSecond * (1 + amount / 100);
      stats.shotsPerSecond = clamp(changed, LOWEST_FIRE_RATE, HIGHEST_FIRE_RATE);
    },
  },
  shots: {
    baseAmount: 1,
    amountPerLevel: 1,
    maxLevel: 1,
    canBeCursed: false,
    isUseful: (run) => run.weapon.stats.shotsPerVolley < MOST_SHOTS_PER_VOLLEY,
    apply: (run, amount) => {
      const { stats } = run.weapon;
      stats.shotsPerVolley = Math.min(MOST_SHOTS_PER_VOLLEY, stats.shotsPerVolley + amount);
    },
  },
  pierce: {
    baseAmount: 1,
    amountPerLevel: 1,
    maxLevel: 1,
    canBeCursed: false,
    isUseful: (run) => run.weapon.stats.pierce < MOST_PIERCE,
    apply: (run, amount) => {
      const { stats } = run.weapon;
      stats.pierce = Math.min(MOST_PIERCE, stats.pierce + amount);
    },
  },
  health: {
    baseAmount: 15,
    amountPerLevel: 5,
    maxLevel: 4,
    canBeCursed: false,
    isUseful: (run) => run.hero.health <= MOST_HEALTH_WORTH_HEALING,
    apply: (run, amount) => {
      run.hero.health = Math.min(HERO_MAX_HEALTH, run.hero.health + amount);
    },
  },
} satisfies Record<string, Upgrade>;

/** The name of an upgrade in `UPGRADES`. */
export type UpgradeKind = keyof typeof UPGRADES;
