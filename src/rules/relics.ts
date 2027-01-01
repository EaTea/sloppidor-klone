/**
 * Relics: helps that a run can carry, bought with bones. Each is a change to the
 * run's setup, so the rest of the rules never ask which relic a run has, only
 * what its numbers are.
 *
 *   relics --> setupWithRelics --> RunSetup --> createGame --> the rules
 *
 * No two relics change the same number, so the order they are applied in makes
 * no difference. A relic added later must keep to that.
 */
import type { DemonTraits } from './demons';
import { STANDARD_RUN_SETUP, type RunSetup } from './runSetup';

/** The name a relic is remembered by. */
export type RelicKind =
  | 'crackedShields'
  | 'hollowBones'
  | 'faintCall'
  | 'firstRites'
  | 'secondBreath'
  | 'thinVeil';

/** One relic. */
export interface Relic {
  /** The name shown to the player. */
  name: string;
  /** What it does, in a few plain words; keep in step with the numbers. */
  effect: string;
  /** A copy of a setup with this relic's numbers in it. */
  apply: (setup: Readonly<RunSetup>) => RunSetup;
}

/**
 * A copy of a setup with some of its numbers for demons changed. Used by the
 * relics here and by the vows (vows.ts), which change a setup the same way.
 */
export function withTraits(setup: Readonly<RunSetup>, traits: Partial<DemonTraits>): RunSetup {
  return { ...setup, demonTraits: { ...setup.demonTraits, ...traits } };
}

/** Every relic, in the order they are offered. */
export const RELICS: Record<RelicKind, Relic> = {
  crackedShields: {
    name: 'Cracked shields',
    effect: 'Broken shields shatter and hurt demons near',
    apply: (setup) => withTraits(setup, { shardShare: 3, shardRadius: 1.5 }),
  },
  hollowBones: {
    name: 'Hollow bones',
    effect: 'Splitters are frail and leave one splitling',
    apply: (setup) => withTraits(setup, { splitlingCount: 1, splitterHealthFactor: 0.3 }),
  },
  faintCall: {
    name: 'Faint call',
    effect: 'Summoners are frail and call a lone grunt',
    apply: (setup) => withTraits(setup, { gruntsPerCall: 1, summonerHealthFactor: 0.3 }),
  },
  firstRites: {
    name: 'First rites',
    effect: 'Every gate comes strengthened once',
    // Every gate, as a start for the first pair alone won no more runs: gates
    // that early are filled anyway. One level, as two also turned every penalty
    // good: at one a penalty only shrinks, and still needs a level to lift.
    apply: (setup) => ({ ...setup, gateStartLevels: 1 }),
  },
  secondBreath: {
    name: 'Second breath',
    effect: 'Once, a fatal hit leaves 25 health',
    apply: (setup) => ({ ...setup, secondBreathHealth: 25 }),
  },
  thinVeil: {
    name: 'Thin veil',
    effect: 'Shots fly on through gates, much weaker',
    apply: (setup) => ({ ...setup, gatePassShare: 0.5 }),
  },
};

/** True if a name, from outside the program, is of a relic. */
export function isRelicKind(name: unknown): name is RelicKind {
  // `hasOwn`, so that names such as "toString" are not mistaken for relics.
  return typeof name === 'string' && Object.hasOwn(RELICS, name);
}

/**
 * The setup of a run that carries some relics, to hand to `createGame`. With
 * none it is `STANDARD_RUN_SETUP` itself. Naming a relic twice changes nothing
 * more.
 */
export function setupWithRelics(relics: readonly RelicKind[]): Readonly<RunSetup> {
  return relics.reduce<Readonly<RunSetup>>(
    (setup, kind) => RELICS[kind].apply(setup),
    STANDARD_RUN_SETUP,
  );
}
