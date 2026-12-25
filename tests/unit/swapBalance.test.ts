/**
 * Holds up the point of weapon gates: refusing every one must not be the best
 * way to play, and no weapon may be so good, kept for a whole run, that it is.
 * The same bot and seeds as balance.test.ts, in a file of its own so that the
 * two run side by side. It guards the numbers in weapons/ and `swapWeapon`.
 */
import { describe, expect, it } from 'vitest';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { alwaysSwap, botTarget, neverSwap, play, SEEDS, type Choice, type Run } from './bot';

const ALL_WEAPONS = Object.keys(WEAPONS) as WeaponKind[];

/** Runs that start with a weapon, on seeds shared by both ways of playing. */
function playRuns(weapon: WeaponKind, choose: Choice): Run[] {
  return SEEDS.map((seed) => play(weapon, seed, (state) => botTarget(state, choose)));
}

/** The share of runs that were won. */
function shareWon(runs: readonly Run[]): number {
  return runs.filter((run) => run.outcome === 'won').length / runs.length;
}

describe('swap balance', () => {
  // Filled in by the first tests and compared by the last, as runs are slow.
  const keeping: Run[] = [];
  const swapping: Run[] = [];

  it.each(ALL_WEAPONS)('has fair runs that keep the %s throughout', (kind) => {
    const runs = playRuns(kind, neverSwap);
    keeping.push(...runs);

    // Wide, since ten runs say little: over more seeds the weapons win from a
    // third to two thirds of the time. Only one that is far out fails.
    expect(shareWon(runs)).toBeGreaterThan(0.1);
    expect(shareWon(runs)).toBeLessThan(0.85);
  }, 60_000);

  it.each(ALL_WEAPONS)('plays runs that start with the %s and take every other', (kind) => {
    swapping.push(...playRuns(kind, alwaysSwap));
  }, 60_000);

  // Looks at runs won: how long they last hid that refusing won half as often again.
  it('does not reward refusing every swap', () => {
    expect(keeping.length).toBe(swapping.length);
    expect(shareWon(keeping) - shareWon(swapping)).toBeLessThan(0.12);
  });
});
