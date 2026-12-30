/**
 * The two relics that together help the simple bot most must not make runs easy.
 * Measured over 80 seeds they won 66% with the Vigil (none: 40%), and 76% with the
 * Alchemist, whose bursts gain most from them; over the few played here the share
 * wanders by some ten points, so the limit is loose. The same seeds are played without relics too, as they must also be worth carrying.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS } from '../../../src/rules/loadouts';
import { setupWithRelics, type RelicKind } from '../../../src/rules/relics';
import { botTarget, play } from '../bot';

const SEEDS = Array.from({ length: 20 }, (_unused, index) => index + 1);

describe('balance of the strongest two relics', () => {
  /** The share of the seeds that the bot wins with some relics. */
  function shareWonWith(relics: readonly RelicKind[]): number {
    const setup = setupWithRelics(relics);
    const runs = SEEDS.map((seed) => play(LOADOUTS.vigil, seed, (state) => botTarget(state), setup));

    return runs.filter((run) => run.outcome === 'won').length / runs.length;
  }

  it('wins more runs than with none, but still loses a fair share', () => {
    const won = shareWonWith(['crackedShields', 'thinVeil']);

    expect(won).toBeGreaterThan(shareWonWith([]));
    expect(won).toBeLessThanOrEqual(0.8);
  }, 120_000);
});
