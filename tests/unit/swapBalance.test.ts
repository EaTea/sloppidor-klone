/**
 * Holds up the point of weapon gates: refusing every one must not be the best
 * way to play, and no weapon may be so good, kept for a whole run, that it is.
 * The same bot and seeds as balance.test.ts, in a file of its own so that the
 * two run side by side. It guards the numbers in weapons/ and `swapWeapon`.
 */
import { describe, expect, it } from 'vitest';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { alwaysSwap, botTarget, mean, median, neverSwap, play, SEEDS, type Choice } from './bot';

const ALL_WEAPONS = Object.keys(WEAPONS) as WeaponKind[];

/** The median length of the runs that start with a weapon, in seconds. */
function typicalRun(weapon: WeaponKind, choose: Choice): number {
  return median(SEEDS.map((seed) => play(weapon, seed, (s) => botTarget(s, choose)).seconds));
}

describe('swap balance', () => {
  // Filled in by the first tests and compared by the last two, as runs are slow.
  const keeping = new Map<WeaponKind, number>();

  it.each(ALL_WEAPONS)('plays runs that keep the %s throughout', (kind) => {
    keeping.set(kind, typicalRun(kind, neverSwap));
    expect(keeping.get(kind)).toBeGreaterThan(3.5 * 60);
  }, 60_000);

  it('has no weapon that stands out when it is kept for a whole run', () => {
    expect(keeping.size).toBe(ALL_WEAPONS.length);
    const ordinary = mean([...keeping.values()]);

    for (const seconds of keeping.values()) {
      expect(seconds / ordinary).toBeGreaterThan(0.85);
      expect(seconds / ordinary).toBeLessThan(1.15);
    }
  });

  it('does not reward refusing every swap', () => {
    // Runs that take every weapon soon hold them all, so one start is enough.
    const swapping = typicalRun('crossbow', alwaysSwap);

    expect(mean([...keeping.values()]) / swapping).toBeLessThan(1.3);
  }, 60_000);
});
