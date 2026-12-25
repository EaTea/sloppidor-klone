/**
 * The simple bot that the balance checks play with, through the same input the
 * player has. Shared by balance.test.ts (weapons), swapBalance.test.ts and
 * loadoutBalance.test.ts, which are separate files so that they run side by side.
 */
import { HERO_HALF_WIDTH } from '../../src/rules/enemyShots';
import { gateAmount, type Gate, type GateKind, type GatePair } from '../../src/rules/gates';
import type { Loadout } from '../../src/rules/loadouts';
import type { WeaponKind } from '../../src/rules/weapons';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import { HERO_MAX_X, TICK_SECONDS } from '../../src/rules/world';

export const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** A bot still alive after this long counts as having lasted this long. */
const LONGEST_SECONDS = 15 * 60;

/** The bot looks again this often, about as quickly as a person reacts. */
const SECONDS_PER_DECISION = 0.15;

/** How long before an enemy shot arrives the bot minds it. */
const SECONDS_OF_WARNING = 0.6;
/** Room the bot leaves between itself and the edge of a shot. */
const DODGE_ROOM = 0.04;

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
export type Choice = (pair: GatePair, state: GameState) => number;

export const bestSide: Choice = (pair, { hero }) =>
  worth(pair.left, hero.health, pair.weapon) >= worth(pair.right, hero.health, pair.weapon) ? -1 : 1;

/** Keeps the first weapon: takes the other side of every weapon gate. */
export const neverSwap: Choice = (pair, state) => {
  if (pair.left.kind === 'weapon') {
    return 1;
  }
  return pair.right.kind === 'weapon' ? -1 : bestSide(pair, state);
};

/** Takes every weapon offered, and otherwise the better side. */
export const alwaysSwap: Choice = (pair, state) => {
  if (pair.left.kind === 'weapon') {
    return -1;
  }
  return pair.right.kind === 'weapon' ? 1 : bestSide(pair, state);
};

/**
 * The bot's target, moved aside if an enemy shot is about to arrive there, as a
 * person would: to the nearest clear spot beside one of the shots coming.
 */
function stepAside(state: GameState, targetX: number): number {
  const coming = state.enemyShots.filter(
    (shot) => shot.distance / shot.speed < SECONDS_OF_WARNING,
  );
  const clearance = (radius: number): number => radius + HERO_HALF_WIDTH + DODGE_ROOM;
  const isClear = (x: number): boolean =>
    coming.every((shot) => Math.abs(shot.x - x) >= clearance(shot.radius) - 1e-9);
  if (isClear(targetX)) {
    return targetX;
  }

  const [nearest] = coming
    .flatMap((shot) => [shot.x - clearance(shot.radius), shot.x + clearance(shot.radius)])
    .filter((x) => Math.abs(x) <= HERO_MAX_X && isClear(x))
    .sort((first, second) => Math.abs(first - state.hero.x) - Math.abs(second - state.hero.x));
  return nearest ?? targetX;
}

/** Where the bot would head if nothing were being shot at it. */
function preferredTarget(state: GameState, choose: Choice): number {
  const [demon] = state.demons
    .filter((candidate) => candidate.distance < 30)
    .sort((first, second) => first.distance - second.distance);
  const gates = state.gates[0];

  if (gates && gates.distance < 9 && !(demon && demon.distance < 5)) {
    return choose(gates, state) * 0.4;
  }
  return demon ? demon.x : state.hero.x;
}

/**
 * Where the bot heads: the better side of a gate that is close, unless a demon
 * is closer still; otherwise under the nearest demon. Either way it steps out of
 * the way of enemy shots.
 */
export function botTarget(state: GameState, choose: Choice = bestSide): number {
  return stepAside(state, preferredTarget(state, choose));
}

/** What one run came to. */
export interface Run {
  seconds: number;
  /** Pairs that offered a weapon, and a special. */
  weaponPairs: number;
  specialPairs: number;
  swaps: number;
  specialsTaken: number;
}

/** Plays one run to its end. */
export function play(
  start: WeaponKind | Loadout,
  seed: number,
  chooseTarget: (state: GameState) => number,
): Run {
  const state = createGame(seed, start);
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
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((first, second) => first - second);
  const half = sorted.length / 2;

  return (sorted[Math.ceil(half) - 1]! + sorted[Math.floor(half)]!) / 2;
}

/** The mean of a list. */
export function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
