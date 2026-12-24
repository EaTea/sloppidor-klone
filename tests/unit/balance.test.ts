/**
 * A check that a run is about the intended length, played by a simple bot
 * through the same input the player has. It guards the balance numbers; it is
 * not a claim about how long a person lasts. Every weapon plays the same seeds
 * and is held close to the crossbow. Runs take weapon gates and specials as they
 * come, so "a weapon's run" is one that STARTS with it.
 */
import { describe, expect, it } from 'vitest';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import {
  alwaysSwap,
  bestSide,
  botTarget,
  mean,
  median,
  play,
  SEEDS,
  type Choice,
  type Run,
} from './bot';

const ALL_WEAPONS = Object.keys(WEAPONS) as WeaponKind[];
const OTHER_WEAPONS = ALL_WEAPONS.filter((kind) => kind !== 'crossbow');

describe('balance', () => {
  // Worked out once, on first use, and shared by the tests that compare with it.
  const played = new Map<string, Run[]>();
  const runsOf = (weapon: WeaponKind, choose: Choice = bestSide): Run[] => {
    const key = `${weapon} ${choose.name}`;
    const known =
      played.get(key) ?? SEEDS.map((seed) => play(weapon, seed, (s) => botTarget(s, choose)));
    played.set(key, known);
    return known;
  };
  const typicalRun = (weapon: WeaponKind, choose?: Choice): number =>
    median(runsOf(weapon, choose).map((run) => run.seconds));

  it('lets a simple player last 3.5 to 6 minutes in the median crossbow run', () => {
    expect(typicalRun('crossbow')).toBeGreaterThan(3.5 * 60);
    expect(typicalRun('crossbow')).toBeLessThan(6 * 60);
  }, 30_000);

  it.each(OTHER_WEAPONS)('keeps the %s’s median run near the crossbow’s', (kind) => {
    const ratio = typicalRun(kind) / typicalRun('crossbow');

    expect(ratio).toBeGreaterThan(0.75);
    expect(ratio).toBeLessThan(1.3);
  }, 30_000);

  it('is much the same for a player who takes every weapon offered', () => {
    // Such a run is spent with all the weapons, so it is held to all of them.
    const ordinary = mean(ALL_WEAPONS.map((kind) => typicalRun(kind)));
    const ratio = typicalRun('crossbow', alwaysSwap) / ordinary;

    expect(ratio).toBeGreaterThan(0.75);
    expect(ratio).toBeLessThan(1.3);
  }, 30_000);

  it('offers weapons and specials several times in a run', () => {
    const runs = ALL_WEAPONS.flatMap((kind) => runsOf(kind));
    const average = (of: (run: Run) => number): number => mean(runs.map(of));

    expect(average((run) => run.weaponPairs)).toBeGreaterThan(2);
    expect(average((run) => run.specialsTaken)).toBeGreaterThan(0.5);
  }, 30_000);

  // Weapons that cover a wide stretch from the middle hold out longest. About one
  // idle fire flask run in four lasts over two minutes, and a rare one five, so
  // this looks at the typical run and not at the longest.
  it.each(ALL_WEAPONS)('overruns a player with the %s who does nothing', (kind) => {
    const idle = SEEDS.map((seed) => play(kind, seed, () => 0).seconds);

    expect(median(idle)).toBeLessThan(2 * 60);
  });
});
