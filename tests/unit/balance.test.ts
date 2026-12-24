/**
 * A check that a run is about the intended length, played by a simple bot
 * through the same input the player has. It guards the balance numbers; it is
 * not a claim about how long a person lasts. Every weapon plays the same seeds
 * and is held close to the crossbow. Runs take weapon gates and specials as they
 * come, so "a weapon's run" is one that STARTS with it.
 */
import { describe, expect, it } from 'vitest';
import { gateAmount, type Gate, type GateKind, type GatePair } from '../../src/rules/gates';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import { TICK_SECONDS } from '../../src/rules/world';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A bot still alive after this long counts as having lasted this long. */
const LONGEST_SECONDS = 15 * 60;

/** The bot looks again this often, about as quickly as a person reacts. */
const SECONDS_PER_DECISION = 0.15;

/**
 * How much the bot wants each kind of offer. A weapon is preferred to the lesser
 * upgrades only, so that it swaps now and then, as a person might.
 */
const WANT: Record<GateKind, number> = {
  special: 7,
  weapon: 3.5,
  shots: 5,
  damage: 4,
  fireRate: 3,
  pierce: 2,
  health: 1,
};

/** How much the bot wants one gate: never a penalty, health first when low. */
function worth(gate: Gate, health: number, weapon: WeaponKind): number {
  if (gateAmount(gate, weapon) < 0) {
    return -1;
  }
  return gate.kind === 'health' && health < 50 ? 6 : WANT[gate.kind];
}

/** How a bot picks between a gate pair's sides: -1 for the left, 1 for the right. */
type Choice = (pair: GatePair, state: GameState) => number;

const bestSide: Choice = (pair, { hero }) =>
  worth(pair.left, hero.health, pair.weapon) >= worth(pair.right, hero.health, pair.weapon) ? -1 : 1;

/** Takes every weapon offered, and otherwise the better side. */
const alwaysSwap: Choice = (pair, state) => {
  if (pair.left.kind === 'weapon') {
    return -1;
  }
  return pair.right.kind === 'weapon' ? 1 : bestSide(pair, state);
};

/**
 * Where the bot heads: the better side of a gate that is close, unless a demon
 * is closer still; otherwise under the nearest demon.
 */
function botTarget(state: GameState, choose: Choice = bestSide): number {
  const [demon] = state.demons
    .filter((candidate) => candidate.distance < 30)
    .sort((first, second) => first.distance - second.distance);
  const gates = state.gates[0];

  if (gates && gates.distance < 9 && !(demon && demon.distance < 5)) {
    return choose(gates, state) * 0.4;
  }
  return demon ? demon.x : state.hero.x;
}

/** What one run came to. */
interface Run {
  seconds: number;
  /** Pairs that offered a weapon, and a special. */
  weaponPairs: number;
  specialPairs: number;
  swaps: number;
  specialsTaken: number;
}

/** Plays one run to its end. */
function play(
  weapon: WeaponKind,
  seed: number,
  chooseTarget: (state: GameState) => number,
): Run {
  const state = createGame(seed, weapon);
  const run = { seconds: 0, weaponPairs: 0, specialPairs: 0, swaps: 0, specialsTaken: 0 };
  let targetX = 0;
  let nextDecisionSeconds = 0;
  let pairsSeen = 0;

  while (!state.isOver && state.elapsedSeconds < LONGEST_SECONDS) {
    if (state.elapsedSeconds >= nextDecisionSeconds) {
      targetX = chooseTarget(state);
      nextDecisionSeconds += SECONDS_PER_DECISION;
    }
    const events = advanceGame(state, { targetX }, TICK_SECONDS);

    if (state.gatePairNumber > pairsSeen) {
      pairsSeen = state.gatePairNumber;
      const { left, right } = state.gates.at(-1)!;
      run.weaponPairs += left.kind === 'weapon' || right.kind === 'weapon' ? 1 : 0;
      run.specialPairs += left.kind === 'special' || right.kind === 'special' ? 1 : 0;
    }
    for (const event of events) {
      if (event.type === 'gateTaken') {
        run.swaps += event.kind === 'weapon' ? 1 : 0;
        run.specialsTaken += event.kind === 'special' ? 1 : 0;
      }
    }
  }
  run.seconds = state.elapsedSeconds;
  return run;
}

/** The middle value of a list. */
function median(values: readonly number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  const half = sorted.length / 2;

  return (sorted[Math.ceil(half) - 1]! + sorted[Math.floor(half)]!) / 2;
}

/** The mean of a list. */
function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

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

  it.each(ALL_WEAPONS)(
    'overruns a player with the %s who does nothing within 100 seconds',
    (kind) => {
      for (const seed of SEEDS) {
        expect(play(kind, seed, () => 0).seconds).toBeLessThan(100);
      }
    },
  );
});
