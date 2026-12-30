/**
 * The two relics that together help the simple bot most must not make runs easy.
 * They help the Alchemist more than anyone, whose bursts reach past gates: over 60
 * seeds they won 72% (none: 50%). Over the few played here the share wanders by some
 * ten points, so the limit is loose. The same seeds are played without relics too,
 * as they must also be worth carrying. And the Thin veil is played alone with a
 * Reaper who keeps the sickle, which once won 88% of runs with it, and now 63%.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS } from '../../../src/rules/loadouts';
import { setupWithRelics, type RelicKind } from '../../../src/rules/relics';
import { botTarget, neverSwap, play } from '../bot';

const SEEDS = Array.from({ length: 20 }, (_unused, index) => index + 1);

describe('balance of the strongest two relics', () => {
  /** The share of the seeds that the bot wins with some relics. */
  function shareWonWith(relics: readonly RelicKind[]): number {
    const setup = setupWithRelics(relics);
    const runs = SEEDS.map((seed) => play(LOADOUTS.alchemist, seed, (state) => botTarget(state), setup));

    return runs.filter((run) => run.outcome === 'won').length / runs.length;
  }

  it('wins more runs than with none, but still loses a fair share', () => {
    const won = shareWonWith(['crackedShields', 'thinVeil']);

    expect(won).toBeGreaterThan(shareWonWith([]));
    expect(won).toBeLessThanOrEqual(0.8);
  }, 120_000);

  it('does not let a Reaper win nearly every run by keeping the sickle', () => {
    const setup = setupWithRelics(['thinVeil']);
    const runs = SEEDS.map((seed) =>
      play(LOADOUTS.reaper, seed, (state) => botTarget(state, neverSwap), setup),
    );

    const won = runs.filter((run) => run.outcome === 'won').length;
    expect(won / runs.length).toBeLessThanOrEqual(0.8);
  }, 120_000);
});
