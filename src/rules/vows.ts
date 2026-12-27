/**
 * Vows: hardships that a run can be sworn to, bought with bones, which make it
 * pay more. Like a relic (relics.ts), each is a change to the run's setup, so
 * the rest of the rules never ask which vow a run has.
 *
 *   setupWithRelics --> setupWithVows --> RunSetup --> createGame --> the rules
 *                                                                        |
 *                        bones kept <-- bonesWithVows <-- bones gathered <'
 *
 * No vow changes a number that a relic or another vow changes, so the order they
 * are applied in makes no difference. One added later must keep to that.
 */
import { withTraits } from './relics';
import type { RunSetup } from './runSetup';

/** The name a vow is remembered by. */
export type VowKind = 'restlessDead' | 'crownedInRage';

/** One vow. */
export interface Vow {
  /** The name shown to the player. */
  name: string;
  /** What it does, in a few plain words; keep in step with the numbers. */
  effect: string;
  /** A copy of a setup with this vow's numbers in it. */
  apply: (setup: Readonly<RunSetup>) => RunSetup;
}

/** The part of the bones gathered that each vow adds to them. */
const BONUS_PER_VOW = 0.25;

/** Every vow, in the order they are offered. */
export const VOWS: Record<VowKind, Vow> = {
  restlessDead: {
    name: 'Restless dead',
    effect: 'Grunts weave, faster and hardier',
    apply: (setup) =>
      withTraits(setup, { gruntWeaveWidth: 0.3, gruntSpeedFactor: 1.15, gruntHealthFactor: 1.35 }),
  },
  crownedInRage: {
    name: 'Crowned in rage',
    effect: 'The King rages at once and closes in fast',
    // A frenzy from a share of 1 starts as soon as any health is gone. From where
    // he stands, at 15, he then reaches the hero in 30 s, which ends the run.
    apply: (setup) => withTraits(setup, { kingFrenzyFromShare: 1, kingCreepSpeed: 0.5 }),
  },
};

/** True if a name, from outside the program, is of a vow. */
export function isVowKind(name: unknown): name is VowKind {
  // `hasOwn`, so that names such as "toString" are not mistaken for vows.
  return typeof name === 'string' && Object.hasOwn(VOWS, name);
}

/**
 * A setup with some vows sworn on top of it, to hand to `createGame`; the setup
 * is usually that of `setupWithRelics`. With none it is the given setup itself.
 * Naming a vow twice changes nothing more.
 */
export function setupWithVows(
  setup: Readonly<RunSetup>,
  vows: readonly VowKind[],
): Readonly<RunSetup> {
  return vows.reduce<Readonly<RunSetup>>((sworn, kind) => VOWS[kind].apply(sworn), setup);
}

/**
 * The bones a run is worth under its vows: each adds a quarter of those it
 * gathered, rounded down to a whole number. For the app to use as a run ends,
 * as the rules only count what is gathered (`GameState.bones`).
 */
export function bonesWithVows(bones: number, vowCount: number): number {
  return Math.floor(bones * (1 + BONUS_PER_VOW * vowCount));
}
