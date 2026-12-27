/**
 * Both vows together must leave runs winnable. The aim is that the simple bot,
 * with no relic, wins at least about 20% with both. Over 300 seeds it won 29%
 * with the Vigil (none: 44%), 26% with the Alchemist and 21% with the Lancer,
 * which they press hardest. Over the few seeds played here the share wanders by
 * some ten points, so the limit is that far below the aim: it catches a vow that
 * became hopeless, not one a little too harsh. That they make runs harder is not
 * checked, as telling such shares apart takes minutes.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS } from '../../../src/rules/loadouts';
import { STANDARD_RUN_SETUP } from '../../../src/rules/runSetup';
import { setupWithVows } from '../../../src/rules/vows';
import { botTarget, play } from '../bot';

const SEEDS = Array.from({ length: 20 }, (_unused, index) => index + 1);

describe('balance of both vows', () => {
  it.each(['vigil', 'lancer'] as const)('still lets some runs of the %s be won', (loadout) => {
    const setup = setupWithVows(STANDARD_RUN_SETUP, ['restlessDead', 'crownedInRage']);
    const runs = SEEDS.map((seed) => play(LOADOUTS[loadout], seed, (state) => botTarget(state), setup));
    const won = runs.filter((run) => run.outcome === 'won').length / runs.length;

    expect(won).toBeGreaterThanOrEqual(0.1);
  }, 120_000);
});
