/**
 * Gates. They come down the corridor in pairs, one for each half; the half the
 * hero is in when a pair arrives is what is taken. Shooting a half makes its
 * offer better, one level for every few hits.
 *
 *        x < 0              x >= 0
 *     +-----------+      +-----------+
 *     |    +3     |      |   Lance   |    <-- one `GatePair`, two `Gate`s
 *     |  damage   |      |           |
 *     |#####      |      |##         |    <-- hits towards the next level
 *     +-----------+      +-----------+
 *
 * Most gates offer an upgrade. Later, one side of a pair may instead offer
 * another weapon, or the held weapon's special upgrade.
 *
 * game.ts schedules, moves and takes pairs; hits.ts sends shots into them.
 * Gates draw on their own random source, so they never disturb the waves.
 */
import type { GameEvent } from './events';
import type { RandomSource } from './random';
import type { RunSetup } from './runSetup';
import {
  amountAtLevel,
  canBeCursed,
  chooseSecondBonus,
  isUseful,
  swapWeapon,
  takeUpgrade,
  UPGRADE_KINDS,
  upgradeSizes,
  type SecondBonus,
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

export const FIRST_WEAPON_PAIR = 4;
/**
 * For each pair that may offer a weapon. As two never come in a row, this makes
 * roughly one pair in four.
 */
const WEAPON_CHANCE = 1 / 3;
/**
 * The most levels a weapon gate can gain: as many as a damage gate, so that a
 * run which fills its gates loses nothing by taking a weapon.
 */
export const WEAPON_GATE_LEVELS = 4;

export const FIRST_SPECIAL_PAIR = 5;
const SPECIAL_CHANCE = 0.2;

/** What every gate has, whatever it offers. */
interface GateProgress {
  /** How many times it has been strengthened. */
  level: number;
  /** Hits so far towards the next level. */
  hits: number;
  /** Only upgrade gates are ever cursed. */
  isCursed: boolean;
}

/** A gate offering a bigger number, or health. */
export interface UpgradeGate extends GateProgress {
  kind: UpgradeKind;
}

/**
 * A gate offering another weapon, which comes with a damage upgrade and a second
 * one, each as big as a gate of that kind and the same level.
 */
export interface WeaponGate extends GateProgress {
  kind: 'weapon';
  weapon: WeaponKind;
  secondBonus: SecondBonus;
}

/** A gate offering the special upgrade of the pair's weapon. */
export interface SpecialGate extends GateProgress {
  kind: 'special';
}

/** One half of a pair. */
export type Gate = UpgradeGate | WeaponGate | SpecialGate;

export type GateKind = Gate['kind'];

/** Two gates side by side, moving together. */
export interface GatePair {
  distance: number;
  /** Hits either side needs to gain a level. */
  hitsPerLevel: number;
  /** Covers x below 0. */
  left: Gate;
  /** Covers x of 0 and above. */
  right: Gate;
  /** The weapon held when the pair was made, which its offers are sized for. */
  weapon: WeaponKind;
}

/** What has been offered so far, which limits what may be offered next. */
export interface OfferHistory {
  /** The number of the latest pair that offered a weapon; 0 before the first. */
  latestWeaponPair: number;
  /** The weapons whose special has been offered: each at most once in a run. */
  specials: WeaponKind[];
}

/** The parts of a run that new gates depend on. A `GameState` has them. */
export interface GatedRun extends UpgradableRun {
  offered: OfferHistory;
  /** Where the weapons of weapon gates come from, and the levels gates start with. */
  setup: Readonly<Pick<RunSetup, 'weaponPool' | 'gateStartLevels'>>;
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

/** The most levels a gate can gain; one that can gain none starts full. */
export function maxLevelOf(gate: Readonly<Gate>, weapon: WeaponKind): number {
  switch (gate.kind) {
    case 'weapon':
      return WEAPON_GATE_LEVELS;
    case 'special':
      return 0;
    default:
      return upgradeSizes(weapon, gate.kind).maxLevel;
  }
}

/**
 * The number a gate of a pair sized for `weapon` offers right now; negative
 * while it is under a curse. For a weapon gate it is all the bonus damage;
 * a fire rate bonus is shown apart (see drawing/gates.ts).
 */
export function gateAmount(gate: Readonly<Gate>, weapon: WeaponKind): number {
  switch (gate.kind) {
    case 'weapon':
      return (
        amountAtLevel(gate.weapon, 'damage', gate.level, false) *
        (gate.secondBonus === 'damage' ? 2 : 1)
      );
    case 'special':
      return 0;
    default:
      return amountAtLevel(weapon, gate.kind, gate.level, gate.isCursed);
  }
}

/** The weapon a gate's offer is about: the one offered, or the pair's. */
function weaponOf(gate: Readonly<Gate>, pair: Readonly<GatePair>): WeaponKind {
  return gate.kind === 'weapon' ? gate.weapon : pair.weapon;
}

/** True once a gate cannot be strengthened further, so shots go through it. */
export function isGateFull(gate: Readonly<Gate>, weapon: WeaponKind): boolean {
  return gate.level >= maxLevelOf(gate, weapon);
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

/** A gate nobody has shot yet, offering an upgrade. */
function upgradeGate(kind: UpgradeKind, isCursed = false): UpgradeGate {
  return { kind, level: 0, hits: 0, isCursed };
}

/** The weapons of the run's pool that a gate could offer: all but the one held. */
function otherWeapons(run: Readonly<GatedRun>): WeaponKind[] {
  return run.setup.weaponPool.filter((kind) => kind !== run.weapon.kind);
}

/**
 * A gate offering some weapon of the run's pool other than the one held. Only to
 * be made if `mayOfferWeapon` says there is one.
 */
function weaponGate(run: Readonly<GatedRun>, random: RandomSource): WeaponGate {
  const weapon = pick(otherWeapons(run), random);

  return {
    kind: 'weapon',
    weapon,
    secondBonus: chooseSecondBonus(run, weapon),
    level: 0,
    hits: 0,
    isCursed: false,
  };
}

/**
 * The one upgrade beside a weapon or a special. Only one is needed, so there is
 * no call for the health that `offerableKinds` may add to make up two.
 */
function usefulKind(run: Readonly<GatedRun>, random: RandomSource): UpgradeKind {
  return pick(
    UPGRADE_KINDS.filter((kind) => isUseful(run, kind)),
    random,
  );
}

/**
 * True if this pair may offer another weapon, before chance has its say. False if
 * the pool has no other, so that no random number is drawn for it.
 */
function mayOfferWeapon(pairNumber: number, run: Readonly<GatedRun>): boolean {
  const { latestWeaponPair } = run.offered;

  return (
    pairNumber >= FIRST_WEAPON_PAIR &&
    latestWeaponPair !== pairNumber - 1 &&
    otherWeapons(run).length > 0
  );
}

/** True if this pair may offer the held weapon's special: until the run has one. */
function mayOfferSpecial(pairNumber: number, run: Readonly<GatedRun>): boolean {
  return (
    pairNumber >= FIRST_SPECIAL_PAIR &&
    !run.weapon.hasSpecial &&
    !run.offered.specials.includes(run.weapon.kind)
  );
}

/**
 * The two gates of a pair, in no particular order. Usually two different
 * upgrades. Now and then one is a weapon or the special instead. Beside a weapon
 * the upgrade is never cursed, so that keeping your weapon is never a penalty.
 */
function chooseOffers(
  pairNumber: number,
  run: Readonly<GatedRun>,
  random: RandomSource,
): readonly [Gate, Gate] {
  const kinds: readonly UpgradeKind[] =
    pairNumber === 1 ? ['damage', 'shots'] : offerableKinds(run);

  /** An upgrade of a kind, perhaps cursed. */
  const maybeCursed = (kind: UpgradeKind): UpgradeGate =>
    upgradeGate(
      kind,
      pairNumber >= FIRST_CURSED_PAIR && canBeCursed(kind) && random() < CURSE_CHANCE,
    );

  if (mayOfferWeapon(pairNumber, run) && random() < WEAPON_CHANCE) {
    return [weaponGate(run, random), upgradeGate(usefulKind(run, random))];
  }
  if (mayOfferSpecial(pairNumber, run) && random() < SPECIAL_CHANCE) {
    const special: SpecialGate = { kind: 'special', level: 0, hits: 0, isCursed: false };
    return [special, maybeCursed(usefulKind(run, random))];
  }

  const oneKind = pick(kinds, random);
  const otherKind = pick(
    kinds.filter((kind) => kind !== oneKind),
    random,
  );
  return [maybeCursed(oneKind), maybeCursed(otherKind)];
}

/**
 * Makes the pair numbered `pairNumber` (from 1) at the far end of the corridor,
 * suiting the run. The first pair is always damage and shots, the clearest
 * choice to learn on. Called by game.ts, which then calls `rememberOffers`.
 */
export function createGatePair(
  pairNumber: number,
  run: Readonly<GatedRun>,
  random: RandomSource,
): GatePair {
  const [one, other] = chooseOffers(pairNumber, run, random);
  const [left, right] = random() < 0.5 ? [one, other] : [other, one];

  // Set after the offers are made, so that no random number is drawn for it.
  for (const gate of [left, right]) {
    gate.level = Math.min(run.setup.gateStartLevels, maxLevelOf(gate, run.weapon.kind));
  }

  return {
    distance: FAR_DISTANCE,
    hitsPerLevel: HITS_PER_LEVEL_BASE + HITS_PER_LEVEL_PER_PAIR * pairNumber,
    left,
    right,
    weapon: run.weapon.kind,
  };
}

/** Notes what a new pair offers, to limit later pairs. Called by game.ts. */
export function rememberOffers(run: GatedRun, pairNumber: number, pair: Readonly<GatePair>): void {
  for (const gate of [pair.left, pair.right]) {
    if (gate.kind === 'weapon') {
      run.offered.latestWeaponPair = pairNumber;
    } else if (gate.kind === 'special') {
      run.offered.specials.push(pair.weapon);
    }
  }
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
      weapon: weaponOf(gate, pair),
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

/** Gives the run what a gate offers. */
function takeGate(run: UpgradableRun, gate: Readonly<Gate>): void {
  switch (gate.kind) {
    case 'weapon':
      swapWeapon(run, gate.weapon, gate.level, gate.secondBonus);
      break;
    case 'special':
      run.weapon.hasSpecial = true;
      break;
    default:
      takeUpgrade(run, gate.kind, gate.level, gate.isCursed);
  }
}

/**
 * Gives the run the offer of every pair that has reached the hero's line, from
 * the side the hero is on, and reports it. Returns the pairs still coming.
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
    takeGate(run, gate);
    events.push({
      type: 'gateTaken',
      kind: gate.kind,
      weapon: weaponOf(gate, pair),
      amount: gateAmount(gate, pair.weapon),
      x: heroX,
    });
    return false;
  });
}
