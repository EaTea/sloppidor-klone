/**
 * The two relics that together help the simple bot most must not make runs easy.
 * Measured over 300 seeds they won 61% with the Vigil (none: 44%); over the few
 * played here the share wanders by some ten points, so the limit is loose. The
 * second relic slot, which lets a run carry two, is still to come.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS } from '../../../src/rules/loadouts';
import { setupWithRelics } from '../../../src/rules/relics';
import { botTarget, play } from '../bot';

const SEEDS = Array.from({ length: 20 }, (_unused, index) => index + 1);

describe('balance of the strongest two relics', () => {
  it('still loses a fair share of runs', () => {
    const setup = setupWithRelics(['crackedShields', 'secondBreath']);
    const runs = SEEDS.map((seed) => play(LOADOUTS.vigil, seed, (state) => botTarget(state), setup));
    const won = runs.filter((run) => run.outcome === 'won').length / runs.length;

    expect(won).toBeLessThanOrEqual(0.8);
  }, 120_000);
});
