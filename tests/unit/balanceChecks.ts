/**
 * What every way of starting a run is held to, played by the simple bot (bot.ts)
 * with gates taken as they come. A run now ends, won or lost, so the checks look
 * at how far runs get rather than only at how long they last. Each weapon and
 * loadout has a file of its own in balance/ which calls this, so that they run
 * side by side. Since each is held to the same limits, none can stand far
 * out from the others without failing its own.
 *
 *   start --> met the mid boss --> met the final boss --> won
 *              at least 75%         60 to 85%             35 to 60%   (the aims)
 *
 * Over the few seeds played here the shares wander by some ten points around
 * their true values (over hundreds of seeds every start is within them), so
 * the limits checked are a good deal wider than the aims.
 * The runs are seeded, so a failure means the numbers changed, not bad luck.
 */
import { describe, expect, it } from 'vitest';
import { LOADOUTS, type LoadoutKind } from '../../src/rules/loadouts';
import type { WeaponKind } from '../../src/rules/weapons';
import { botTarget, median, play, type Run } from './bot';

const BALANCE_SEEDS = Array.from({ length: 20 }, (_unused, index) => index + 1);
/**
 * Seeds for the player who does nothing. Those runs are short, and end anywhere from
 * one to five minutes in, so few of them say little: for the bone sling the typical
 * length is 113 seconds over 1,000 seeds, but groups of 20 give 99 to 138, and even
 * groups of 120 vary by some ten seconds.
 */
const IDLE_SEEDS = Array.from({ length: 120 }, (_unused, index) => index + 1);

/** Holds one weapon (with no loadout) or one loadout to the limits. */
export function checkStart(name: WeaponKind | LoadoutKind): void {
  const start = name in LOADOUTS ? LOADOUTS[name as LoadoutKind] : (name as WeaponKind);

  describe(`balance of runs started with ${name}`, () => {
    // Played once, on first use, and shared.
    let played: Run[] | undefined;
    const runs = (): Run[] => {
      played ??= BALANCE_SEEDS.map((seed) => play(start, seed, (state) => botTarget(state)));
      return played;
    };
    const shareOf = (holds: (run: Run) => boolean): number =>
      runs().filter(holds).length / runs().length;
    const medianOf = (of: (run: Run) => number | null): number =>
      median(runs().map(of).filter((value): value is number => value !== null));

    it('nearly always lives to meet a mid boss, and every run ends', () => {
      expect(shareOf((run) => run.reachedMidBoss)).toBeGreaterThanOrEqual(0.75);
      expect(shareOf((run) => run.outcome === null)).toBe(0);
    }, 60_000);

    it('often meets the final boss, and wins about half of the time', () => {
      const reached = shareOf((run) => run.reachedFinalBoss);
      const won = shareOf((run) => run.outcome === 'won');

      expect(reached).toBeGreaterThan(0.3);
      expect(reached).toBeLessThan(1);
      expect(won).toBeGreaterThan(0.15);
      expect(won).toBeLessThan(0.75);
    }, 60_000);

    it('has boss fights of a fair length, and wins in 5 to 6 minutes', () => {
      expect(medianOf((run) => run.midBossKillSeconds)).toBeGreaterThan(10);
      expect(medianOf((run) => run.midBossKillSeconds)).toBeLessThan(30);
      expect(medianOf((run) => run.finalBossKillSeconds)).toBeGreaterThan(20);
      expect(medianOf((run) => run.finalBossKillSeconds)).toBeLessThan(45);
      const wins = medianOf((run) => (run.outcome === 'won' ? run.seconds : null));
      expect(wins).toBeGreaterThan(5 * 60);
      expect(wins).toBeLessThan(6 * 60);
    }, 60_000);

    // Weapons that cover a wide stretch from the middle hold out longest. About
    // one idle fire flask run in four lasts over two minutes, and a rare one
    // five, so the typical run is looked at, and that none is ever won.
    it('soon overruns a player who does nothing, who never wins', () => {
      const idle = IDLE_SEEDS.map((seed) => play(start, seed, () => 0));

      expect(median(idle.map((run) => run.seconds))).toBeLessThan(2 * 60);
      expect(idle.filter((run) => run.outcome === 'won')).toEqual([]);
    }, 60_000);
  });
}
