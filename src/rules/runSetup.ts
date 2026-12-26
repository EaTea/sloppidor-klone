/**
 * What a run is given besides its seed and its loadout. Unlocks between runs
 * will later fill this in; with nothing unlocked a run gets the standard setup.
 *
 *   createGame(seed, start, triedBoss, setup) --> GameState.setup --> gates.ts
 *                                                         |
 *                                                         `--> game.ts --> demons,
 *                                                                          hits.ts
 */
import { STANDARD_DEMON_TRAITS, type DemonTraits } from './demons/shared';
import type { WeaponKind } from './weapons';

/** What a run is given from outside, fixed for the whole run. */
export interface RunSetup {
  /** The weapons its gates may offer. */
  weaponPool: readonly WeaponKind[];
  /** Its numbers for what demons do, such as how many a splitter leaves. */
  demonTraits: Readonly<DemonTraits>;
}

/**
 * The setup of a run with nothing unlocked, used by `createGame` unless it is
 * given another. The pool is listed by hand, so that a weapon added to
 * `WEAPONS` later is not offered until it is unlocked.
 *
 * The order matters: a gate picks its weapon by a seeded random index into the
 * pool, so reordering it changes what the same seed offers (and breaks replays).
 * It is the order of the keys of `WEAPONS`.
 */
export const STANDARD_RUN_SETUP: Readonly<RunSetup> = {
  weaponPool: ['crossbow', 'scattergun', 'lance', 'fireFlask', 'chainBolt'],
  demonTraits: STANDARD_DEMON_TRAITS,
};
