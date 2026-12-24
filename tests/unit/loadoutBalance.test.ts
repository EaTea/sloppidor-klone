/**
 * Holds the three loadouts close to each other, with the same bot and seeds as
 * the weapon checks in balance.test.ts. It guards the numbers in loadouts.ts.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS, type LoadoutKind } from '../../src/rules/loadouts';
import { botTarget, mean, median, play, SEEDS } from './bot';

const KINDS = Object.keys(LOADOUTS) as LoadoutKind[];

describe('loadout balance', () => {
  // Worked out on first use and shared.
  let medians: Map<LoadoutKind, number> | undefined;
  const typicalRuns = (): Map<LoadoutKind, number> => {
    medians ??= new Map(
      KINDS.map((kind) => [
        kind,
        median(SEEDS.map((seed) => play(LOADOUTS[kind], seed, (s) => botTarget(s)).seconds)),
      ]),
    );
    return medians;
  };

  it.each(KINDS)('keeps the median %s run near the others and 3.5 to 6 minutes', (kind) => {
    const seconds = typicalRuns().get(kind)!;
    const ratio = seconds / mean([...typicalRuns().values()]);

    expect(ratio).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.25);
    expect(seconds).toBeGreaterThan(3.5 * 60);
    expect(seconds).toBeLessThan(6 * 60);
  }, 30_000);

  // A typical idle run, not every one: the Butcher’s perk is damage soaked up,
  // which lengthens exactly this, and on one seed in ten past 100 seconds (131).
  it.each(KINDS)('soon overruns an idle %s', (kind) => {
    const idle = SEEDS.map((seed) => play(LOADOUTS[kind], seed, () => 0).seconds);

    expect(median(idle)).toBeLessThan(100);
    expect(Math.max(...idle)).toBeLessThan(140);
  });
});
