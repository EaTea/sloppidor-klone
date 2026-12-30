/**
 * What a run is given besides its seed and its loadout. Unlocks between runs
 * fill this in (relics.ts, vows.ts, and bought weapons below); with nothing
 * unlocked a run gets the standard setup.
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
  /** Levels every gate arrives with, as far as it can go. */
  gateStartLevels: number;
  /**
   * The health a fatal hit leaves instead, once in the run; 0 if there is no
   * second breath.
   */
  secondBreathHealth: number;
  /**
   * The part of its damage a shot keeps when it goes on through an unfinished
   * gate, which costs it all its pierce too; 0 if such a gate absorbs it.
   */
  gatePassShare: number;
}

/**
 * The setup of a run with nothing unlocked, used by `createGame` unless it is
 * given another. The pool is listed by hand, so that a weapon added to
 * `WEAPONS` later is not offered until it is unlocked.
 *
 * The order matters: a gate picks its weapon by a seeded random index into the
 * pool, so reordering it changes what the same seed offers (and breaks replays).
 * It is the order of the keys of `WEAPONS`, without the grave sickle, the funeral
 * bell and the bone sling, which are to be bought and then added by
 * `setupWithWeapons`.
 */
export const STANDARD_RUN_SETUP: Readonly<RunSetup> = {
  weaponPool: ['crossbow', 'scattergun', 'lance', 'fireFlask', 'chainBolt'],
  demonTraits: STANDARD_DEMON_TRAITS,
  gateStartLevels: 0,
  secondBreathHealth: 0,
  gatePassShare: 0,
};

/**
 * A setup whose gates may also offer some bought weapons. They go after the
 * standard ones, in the order given, so that the order stays fixed. With none it
 * is the setup handed in, itself. Called by src/main.ts as a run is made, with
 * `ownedWeapons` (app/unlocks.ts).
 */
export function setupWithWeapons(
  setup: Readonly<RunSetup>,
  weapons: readonly WeaponKind[],
): Readonly<RunSetup> {
  if (weapons.length === 0) {
    return setup;
  }

  return { ...setup, weaponPool: [...setup.weaponPool, ...weapons] };
}
