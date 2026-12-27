/**
 * Both vows together must leave runs winnable. The aim is that the simple bot,
 * with the Vigil and no relic, wins at least about 20% with both. Over 300 seeds
 * it won 44% with none, 30% with Restless dead, 37% with Crowned in rage and 27%
 * with both. That they make runs harder is not checked here: over so few seeds
 * the shares wander by some ten points, and telling 27% from 44% takes minutes.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS } from '../../../src/rules/loadouts';
import { STANDARD_RUN_SETUP } from '../../../src/rules/runSetup';
import { setupWithVows } from '../../../src/rules/vows';
import { botTarget, play } from '../bot';

const SEEDS = Array.from({ length: 20 }, (_unused, index) => index + 1);

describe('balance of both vows', () => {
  it('still lets some runs be won', () => {
    const setup = setupWithVows(STANDARD_RUN_SETUP, ['restlessDead', 'crownedInRage']);
    const runs = SEEDS.map((seed) => play(LOADOUTS.vigil, seed, (state) => botTarget(state), setup));
    const won = runs.filter((run) => run.outcome === 'won').length / runs.length;

    expect(won).toBeGreaterThanOrEqual(0.1);
  }, 120_000);
});
