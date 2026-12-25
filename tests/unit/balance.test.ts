/**
 * Checks of balance that are not about one way of starting: how a player who
 * takes every weapon fares, and what runs are offered. How far runs get, weapon
 * by weapon and loadout by loadout, is in balance/ (see balanceChecks.ts).
 * Played by the simple bot through the same input the player has; it is not a
 * claim about how a person fares.
 */
import { describe, expect, it } from 'vitest';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { alwaysSwap, botTarget, mean, play, SEEDS } from './bot';

const ALL_WEAPONS = Object.keys(WEAPONS) as WeaponKind[];

describe('balance', () => {
  // Such a run is spent with all the weapons, so it is held to the limits that
  // each of them is.
  it('is much the same for a player who takes every weapon offered', () => {
    const runs = [...SEEDS, ...SEEDS.map((seed) => seed + SEEDS.length)].map((seed) =>
      play('crossbow', seed, (state) => botTarget(state, alwaysSwap)),
    );
    const shareOf = (won: boolean[]): number => won.filter(Boolean).length / runs.length;

    expect(shareOf(runs.map((run) => run.reachedFinalBoss))).toBeGreaterThan(0.3);
    expect(shareOf(runs.map((run) => run.reachedFinalBoss))).toBeLessThan(0.9);
    expect(shareOf(runs.map((run) => run.outcome === 'won'))).toBeGreaterThan(0.15);
    expect(shareOf(runs.map((run) => run.outcome === 'won'))).toBeLessThan(0.6);
  }, 60_000);

  it('offers weapons and specials several times in a run', () => {
    const runs = ALL_WEAPONS.flatMap((kind) =>
      SEEDS.slice(0, 4).map((seed) => play(kind, seed, (state) => botTarget(state))),
    );

    expect(mean(runs.map((run) => run.weaponPairs))).toBeGreaterThan(2);
    expect(mean(runs.map((run) => run.specialsTaken))).toBeGreaterThan(0.5);
  }, 60_000);
});
