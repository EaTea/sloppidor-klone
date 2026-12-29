/**
 * Holds up the point of weapon gates: refusing every one must not be the best
 * way to play, and no weapon may be so good, kept for a whole run, that it is.
 * Played with the loadouts, since that is how players start: bare weapons hid
 * that the Vigil, whose gates fill faster, did far better by refusing. In a file
 * of its own so that it runs beside balance.test.ts. It guards the numbers in
 * weapons/ and `swapWeapon`.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS, type LoadoutKind } from '../../src/rules/loadouts';
import { alwaysSwap, botTarget, neverSwap, play, type Choice, type Run } from './bot';

const ALL_LOADOUTS = Object.keys(LOADOUTS) as LoadoutKind[];

/** More than the other checks use, as wins vary a good deal by luck. */
const SWAP_SEEDS = Array.from({ length: 16 }, (_unused, index) => index + 1);

/** Runs that start with a loadout, on seeds shared by both ways of playing. */
function playRuns(loadout: LoadoutKind, choose: Choice): Run[] {
  return SWAP_SEEDS.map((seed) => play(LOADOUTS[loadout], seed, (state) => botTarget(state, choose)));
}

/** The share of runs that were won. */
function shareWon(runs: readonly Run[]): number {
  return runs.filter((run) => run.outcome === 'won').length / runs.length;
}

describe('swap balance', () => {
  // Filled in by the first tests and compared by the last, as runs are slow.
  const keeping: Run[] = [];
  const swapping: Run[] = [];

  it.each(ALL_LOADOUTS)('has fair runs that keep the %s’s weapon throughout', (kind) => {
    const runs = playRuns(kind, neverSwap);
    keeping.push(...runs);

    // Wide, since so few runs say little: over a hundred seeds they win from three
    // in ten to seven in ten. Only one that is far out fails.
    expect(shareWon(runs)).toBeGreaterThan(0.1);
    expect(shareWon(runs)).toBeLessThan(0.9);
  }, 60_000);

  it.each(ALL_LOADOUTS)('plays runs that start as the %s and take every weapon', (kind) => {
    swapping.push(...playRuns(kind, alwaysSwap));
  }, 60_000);

  // Looks at runs won: how long they last hid that refusing won half as often again.
  it('does not reward refusing every swap', () => {
    expect(keeping.length).toBe(swapping.length);
    expect(shareWon(keeping) - shareWon(swapping)).toBeLessThan(0.12);
  });
});
