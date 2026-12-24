/**
 * Upgrade gates. They come down the corridor in pairs, one for each half; the
 * half the hero is in when a pair arrives is the upgrade taken. Shooting a half
 * makes its offer better, one level for every few hits.
 *
 *        x < 0              x >= 0
 *     +-----------+      +-----------+
 *     |    +3     |      |    +1     |    <-- one `GatePair`, two `Gate`s
 *     |  damage   |      |   shot    |
 *     |#####      |      |##         |    <-- hits towards the next level
 *     +-----------+      +-----------+
 *
 * game.ts schedules, moves and takes pairs; hits.ts sends shots into them.
 * Gates draw on their own random source, so they never disturb the waves.
 */
import type { GameEvent } from './events';
import type { RandomSource } from './random';
import {
  applyUpgrade,
  canBeCursed,
  isUseful,
  UPGRADE_KINDS,
  upgradeSizes,
  type UpgradableRun,
  type UpgradeKind,
} from './upgrades';
import type { WeaponKind } from './weapons';
import { FAR_DISTANCE } from './world';

export const FIRST_GATE_SECONDS = 7;
export const SECONDS_BETWEEN_GATES = 11;

/** World units a second towards the hero. */
export const GATE_SPEED = 9;

/** Hits needed for a level are this, plus some more for every pair so far. */
const HITS_PER_LEVEL_BASE = 5;
const HITS_PER_LEVEL_PER_PAIR = 2;

const FIRST_CURSED_PAIR = 3;
const CURSE_CHANCE = 0.3;
/** A cursed gate offers a penalty until it has been strengthened this far. */
const CURSE_LIFTS_AT_LEVEL = 2;

/** One half of a pair. */
export interface Gate {
  kind: UpgradeKind;
  /** How many times it has been strengthened. */
  level: number;
  /** Hits so far towards the next level. */
  hits: number;
  isCursed: boolean;
}

/** Two gates side by side, moving together. */
export interface GatePair {
  distance: number;
  /** Hits either side needs to gain a level. */
  hitsPerLevel: number;
  /** Covers x below 0. */
  left: Gate;
  /** Covers x of 0 and above. */
  right: Gate;
  /**
   * The weapon the offers are sized for; absent means the crossbow, whose pairs
   * carry nothing extra so that recorded runs replay unchanged.
   */
  weapon?: WeaponKind;
}

/**
 * Slack for adding up fractions of a hit, so that rounding crumbs cannot delay
 * a level.
 */
const HIT_TOLERANCE = 1e-9;

/** The side of a pair that something at `x` meets. */
export function gateAt(pair: GatePair, x: number): Gate {
  return x < 0 ? pair.left : pair.right;
}

/**
 * What a gate offers right now; negative while it is under a curse. Every level
 * is an improvement: a penalty shrinks until the curse lifts, then turns into
 * the full offer for that level (damage: -3, -2, +5, +6, +7).
 */
export function gateAmount(gate: Readonly<Gate>, weapon: WeaponKind = 'crossbow'): number {
  const { baseAmount, amountPerLevel } = upgradeSizes(weapon, gate.kind);
  const gainedAmount = amountPerLevel * gate.level;

  if (gate.isCursed && gate.level < CURSE_LIFTS_AT_LEVEL) {
    return -(baseAmount - gainedAmount);
  }
  return baseAmount + gainedAmount;
}

/** True once a gate cannot be strengthened further, so shots go through it. */
export function isGateFull(gate: Readonly<Gate>, weapon: WeaponKind = 'crossbow'): boolean {
  return gate.level >= upgradeSizes(weapon, gate.kind).maxLevel;
}

/**
 * The kinds a new pair may offer: those the run can still use. There must be
 * two different ones, so if fewer are left, health is offered as well even to
 * a healthy hero. (Damage has no limit, so there is always at least one.)
 */
export function offerableKinds(run: Readonly<UpgradableRun>): UpgradeKind[] {
  const kinds = UPGRADE_KINDS.filter((kind) => isUseful(run, kind));

  if (kinds.length < 2 && !kinds.includes('health')) {
    kinds.push('health');
  }
  return kinds;
}

/** Picks one entry of a list that is not empty. */
function pick<Item>(items: readonly Item[], random: RandomSource): Item {
  return items[Math.floor(random() * items.length)]!;
}

/**
 * Makes the pair numbered `pairNumber` (from 1) at the far end of the corridor,
 * offering two different upgrades that suit the run. The first pair is always
 * damage and shots, the clearest choice to learn on. Called by game.ts.
 */
export function createGatePair(
  pairNumber: number,
  run: Readonly<UpgradableRun>,
  random: RandomSource,
): GatePair {
  const kinds: readonly UpgradeKind[] =
    pairNumber === 1 ? ['damage', 'shots'] : offerableKinds(run);
  const oneKind = pick(kinds, random);
  const otherKind = pick(
    kinds.filter((kind) => kind !== oneKind),
    random,
  );
  const [leftKind, rightKind] = random() < 0.5 ? [oneKind, otherKind] : [otherKind, oneKind];

  /** A fresh gate of a kind, perhaps cursed. */
  const createGate = (kind: UpgradeKind): Gate => ({
    kind,
    level: 0,
    hits: 0,
    isCursed: pairNumber >= FIRST_CURSED_PAIR && canBeCursed(kind) && random() < CURSE_CHANCE,
  });

  return {
    distance: FAR_DISTANCE,
    hitsPerLevel: HITS_PER_LEVEL_BASE + HITS_PER_LEVEL_PER_PAIR * pairNumber,
    left: createGate(leftKind),
    right: createGate(rightKind),
    ...(run.weapon.kind !== 'crossbow' && { weapon: run.weapon.kind }),
  };
}

/**
 * Lets the gate at `x` take a shot worth `strength` hits (see `Shot`). Returns
 * true if it absorbed the shot: a full gate does not, and the shot flies on.
 * Reports each level gained. Called by hits.ts for a shot that has reached the
 * pair.
 */
export function strengthenGate(
  pair: GatePair,
  x: number,
  events: GameEvent[],
  strength = 1,
): boolean {
  const gate = gateAt(pair, x);
  if (isGateFull(gate, pair.weapon)) {
    return false;
  }

  gate.hits += strength;
  while (!isGateFull(gate, pair.weapon) && gate.hits >= pair.hitsPerLevel - HIT_TOLERANCE) {
    gate.hits = Math.max(0, gate.hits - pair.hitsPerLevel);
    gate.level += 1;
    events.push({
      type: 'gateLevelledUp',
      kind: gate.kind,
      amount: gateAmount(gate, pair.weapon),
      x,
      distance: pair.distance,
    });
  }
  if (isGateFull(gate, pair.weapon)) {
    gate.hits = 0;
  }
  return true;
}

/** Brings every pair one step nearer. Called by game.ts. */
export function moveGates(pairs: readonly GatePair[], secondsPassed: number): void {
  for (const pair of pairs) {
    pair.distance -= GATE_SPEED * secondsPassed;
  }
}

/**
 * Gives the run the upgrade of every pair that has reached the hero's line,
 * from the side the hero is on, and reports it. Returns the pairs still coming.
 * Called by game.ts after shots have had their chance to strengthen them.
 */
export function takeArrivedGates(
  pairs: readonly GatePair[],
  run: UpgradableRun,
  heroX: number,
  events: GameEvent[],
): GatePair[] {
  return pairs.filter((pair) => {
    if (pair.distance > 0) {
      return true;
    }

    const gate = gateAt(pair, heroX);
    const amount = gateAmount(gate, pair.weapon);
    applyUpgrade(run, gate.kind, amount);
    events.push({ type: 'gateTaken', kind: gate.kind, amount, x: heroX });
    return false;
  });
}
