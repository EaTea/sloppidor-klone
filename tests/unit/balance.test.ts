/**
 * A check that a run is about the intended length, played by a simple bot
 * through the same input the player has. It guards the balance numbers; it is
 * not a claim about how long a person lasts.
 */
import { describe, expect, it } from 'vitest';
import { gateAmount, type Gate } from '../../src/rules/gates';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import type { UpgradeKind } from '../../src/rules/upgrades';
import { TICK_SECONDS } from '../../src/rules/world';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A bot still alive after this long counts as having lasted this long. */
const LONGEST_SECONDS = 15 * 60;

/** The bot looks again this often, about as quickly as a person reacts. */
const SECONDS_PER_DECISION = 0.15;

/** How much the bot wants each kind of upgrade. */
const WANT: Record<UpgradeKind, number> = {
  shots: 5,
  damage: 4,
  fireRate: 3,
  pierce: 2,
  health: 1,
};

/** How much the bot wants one gate: never a penalty, health first when low. */
function worth(gate: Gate, health: number): number {
  if (gateAmount(gate) < 0) {
    return -1;
  }
  return gate.kind === 'health' && health < 50 ? 6 : WANT[gate.kind];
}

/**
 * Where the bot heads: the better side of a gate that is close, unless a demon
 * is closer still; otherwise under the nearest demon.
 */
function botTarget(state: GameState): number {
  const [demon] = state.demons
    .filter((candidate) => candidate.distance < 30)
    .sort((first, second) => first.distance - second.distance);
  const gates = state.gates[0];

  if (gates && gates.distance < 9 && !(demon && demon.distance < 5)) {
    const { health } = state.hero;
    return worth(gates.left, health) >= worth(gates.right, health) ? -0.4 : 0.4;
  }
  return demon ? demon.x : state.hero.x;
}

/** Plays one run and returns how many seconds of game time it lasted. */
function lifetime(seed: number, chooseTarget: (state: GameState) => number): number {
  const state = createGame(seed);
  let targetX = 0;
  let nextDecisionSeconds = 0;

  while (!state.isOver && state.elapsedSeconds < LONGEST_SECONDS) {
    if (state.elapsedSeconds >= nextDecisionSeconds) {
      targetX = chooseTarget(state);
      nextDecisionSeconds += SECONDS_PER_DECISION;
    }
    advanceGame(state, { targetX }, TICK_SECONDS);
  }
  return state.elapsedSeconds;
}

/** The middle value of a list. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  const half = sorted.length / 2;

  return (sorted[Math.ceil(half) - 1]! + sorted[Math.floor(half)]!) / 2;
}

describe('balance', () => {
  it('lets a simple player last 3 to 8 minutes in the median run', () => {
    const typical = median(SEEDS.map((seed) => lifetime(seed, botTarget)));

    expect(typical).toBeGreaterThan(3 * 60);
    expect(typical).toBeLessThan(8 * 60);
  }, 20_000);

  it('overruns a player who does nothing within 90 seconds', () => {
    for (const seed of SEEDS) {
      expect(lifetime(seed, () => 0)).toBeLessThan(90);
    }
  });
});
