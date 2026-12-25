/**
 * What a run starts with. A loadout is a weapon, one perk and one drawback. The
 * perk and the drawback are only numbers in `RunModifiers`, which the rules
 * read without knowing which loadout set them. They belong to the run, so they
 * stay when a gate swaps the weapon.
 *
 *   LOADOUTS --> createGame --> state.modifiers --> game.ts, upgrades.ts, hud.ts
 */
import type { WeaponKind } from './weapons';
import { HERO_MAX_HEALTH } from './world';

/** The numbers of a run that a perk or a drawback may change. */
export interface RunModifiers {
  /** The most health the hero can have. */
  maxHealth: number;
  /** The health the run starts with; no more than `maxHealth`. */
  startingHealth: number;
  /** Health gained as each wave after the first starts. */
  healthPerWave: number;
  /** How many gate hits each hit on a gate counts, as a multiple. */
  gateStrengthFactor: number;
  /** Multiplies the damage of demons that get through and of their shots; rounded. */
  hurtFactor: number;
  /** Multiplies the fastest the hero can move. */
  speedFactor: number;
}

/** A run with no perk and no drawback, such as one started with a bare weapon. */
export const NEUTRAL_MODIFIERS: Readonly<RunModifiers> = {
  maxHealth: HERO_MAX_HEALTH,
  startingHealth: HERO_MAX_HEALTH,
  healthPerWave: 0,
  gateStrengthFactor: 1,
  hurtFactor: 1,
  speedFactor: 1,
};

/** The name a loadout is remembered by. */
export type LoadoutKind = 'vigil' | 'butcher' | 'alchemist';

/** One of the choices offered before a run. */
export interface Loadout {
  /** The name shown to the player. */
  name: string;
  weapon: WeaponKind;
  /** The perk and drawback in a few plain words; keep in step with the numbers. */
  perk: string;
  drawback: string;
  modifiers: Readonly<RunModifiers>;
}

/** Every loadout, in the order they are offered. All are open from the start. */
export const LOADOUTS: Record<LoadoutKind, Loadout> = {
  vigil: {
    name: 'Vigil',
    weapon: 'crossbow',
    perk: 'Gates fill 50% faster',
    drawback: '20 less maximum health',
    modifiers: {
      ...NEUTRAL_MODIFIERS,
      gateStrengthFactor: 1.5,
      maxHealth: 80,
      startingHealth: 80,
    },
  },
  butcher: {
    name: 'Butcher',
    weapon: 'scattergun',
    perk: 'Demons hurt 40% less',
    drawback: 'Moves 25% slower',
    modifiers: { ...NEUTRAL_MODIFIERS, hurtFactor: 0.6, speedFactor: 0.75 },
  },
  alchemist: {
    name: 'Alchemist',
    weapon: 'fireFlask',
    perk: 'Heals 4 each new wave',
    drawback: 'Starts at 60 health',
    modifiers: { ...NEUTRAL_MODIFIERS, healthPerWave: 4, startingHealth: 60 },
  },
};

/** The choice of a player who has never made one. */
export const DEFAULT_LOADOUT: LoadoutKind = 'vigil';

/** True if a name, from outside the program, is a loadout's. */
export function isLoadoutKind(name: unknown): name is LoadoutKind {
  // `hasOwn`, so that names such as "toString" are not mistaken for loadouts.
  return typeof name === 'string' && Object.hasOwn(LOADOUTS, name);
}
