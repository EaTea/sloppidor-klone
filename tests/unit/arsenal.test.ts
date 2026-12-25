/** Weapon gates: when they are offered, and what a run keeps across a swap. */
import { describe, expect, it } from 'vitest';
import { offerText } from '../../src/drawing/gateText';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import {
  createGatePair,
  FIRST_WEAPON_PAIR,
  gateAmount,
  isGateFull,
  rememberOffers,
  strengthenGate,
  takeArrivedGates,
  WEAPON_GATE_LEVELS,
  type GatePair,
  type WeaponGate,
} from '../../src/rules/gates';
import { createSeededRandom, type RandomSource } from '../../src/rules/random';
import { chooseSecondBonus, swapWeapon, takeUpgrade, UPGRADE_KINDS, type UpgradeKind } from '../../src/rules/upgrades';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';

const KINDS = Object.keys(WEAPONS) as WeaponKind[];
const HISTORIES = 500;

/** One of a list, by chance. */
function pick<Item>(items: readonly Item[], random: RandomSource): Item {
  return items[Math.floor(random() * items.length)]!;
}

/** A run holding `weapon` after taking some upgrade gates, chosen by the seed. */
function runWithHistory(weapon: WeaponKind, seed: number): GameState {
  const random = createSeededRandom(seed);
  const state = createGame(seed, weapon);
  const count = Math.floor(random() * 25);

  for (let taken = 0; taken < count; taken += 1) {
    const kind: UpgradeKind = pick(UPGRADE_KINDS.filter((k) => k !== 'health'), random);
    const isCursed = (kind === 'damage' || kind === 'fireRate') && random() < 0.3;
    const level = Math.floor(random() * (kind === 'shots' || kind === 'pierce' ? 2 : 5));
    takeUpgrade(state, kind, level, isCursed);
  }
  return state;
}

/** A pair with a weapon gate on the left. */
function weaponPair(run: GameState, weapon: WeaponKind, level = 0): GatePair {
  return {
    distance: 0,
    hitsPerLevel: 2,
    left: { kind: 'weapon', weapon, secondBonus: 'fireRate', level, hits: 0, isCursed: false },
    right: { kind: 'damage', level: 0, hits: 0, isCursed: false },
    weapon: run.weapon.kind,
  };
}

describe('when a weapon is offered', () => {
  /** The pairs of many long runs, remembering what each offered. */
  function manyRuns(): { number: number; pair: GatePair; run: GameState }[] {
    return Array.from({ length: 200 }, (_unused, seed) => {
      const run = createGame(seed, KINDS[seed % KINDS.length]!);
      const random = createSeededRandom(seed);

      return Array.from({ length: 40 }, (_skipped, index) => {
        const pair = createGatePair(index + 1, run, random);
        rememberOffers(run, index + 1, pair);
        return { number: index + 1, pair, run };
      });
    }).flat();
  }

  const offersWeapon = ({ pair }: { pair: GatePair }): boolean =>
    pair.left.kind === 'weapon' || pair.right.kind === 'weapon';

  it('starts at the fourth pair and never comes twice in a row', () => {
    const offers = manyRuns();

    for (const [index, offer] of offers.entries()) {
      if (offersWeapon(offer)) {
        expect(offer.number).toBeGreaterThanOrEqual(FIRST_WEAPON_PAIR);
        expect(offersWeapon(offers[index - 1]!)).toBe(false);
      }
    }
  });

  it('is in roughly one pair in four, on either side', () => {
    const later = manyRuns().filter((offer) => offer.number >= FIRST_WEAPON_PAIR);
    const offered = later.filter(offersWeapon);

    expect(offered.length / later.length).toBeGreaterThan(0.21);
    expect(offered.length / later.length).toBeLessThan(0.29);
    expect(offered.some(({ pair }) => pair.left.kind === 'weapon')).toBe(true);
    expect(offered.some(({ pair }) => pair.right.kind === 'weapon')).toBe(true);
  });

  it('is never the weapon held, and is beside an upgrade that is no penalty', () => {
    for (const { pair } of manyRuns().filter(offersWeapon)) {
      const [weapon, other] =
        pair.left.kind === 'weapon' ? [pair.left, pair.right] : [pair.right, pair.left];

      expect((weapon as WeaponGate).weapon).not.toBe(pair.weapon);
      expect(weapon.isCursed).toBe(false);
      expect(UPGRADE_KINDS).toContain(other.kind);
      expect(other.isCursed).toBe(false);
    }
  });
});

describe('swapping weapons', () => {
  it('leaves a run as strong as before after a swap away and back, plus the gates’ upgrades', () => {
    for (let seed = 0; seed < HISTORIES; seed += 1) {
      const start = KINDS[seed % KINDS.length]!;
      const other = KINDS[(seed + 1 + (seed % 4)) % KINDS.length]!;
      const level = seed % (WEAPON_GATE_LEVELS + 1);

      const swapper = runWithHistory(start, seed);
      swapWeapon(swapper, other, level);
      swapWeapon(swapper, start, level);
      // Staying, and taking what the two weapon gates bring as ordinary gates.
      const stayer = runWithHistory(start, seed);
      for (const kind of ['damage', 'fireRate', 'damage', 'fireRate'] as const) {
        takeUpgrade(stayer, kind, level, false);
      }

      expect(swapper.weapon.stats).toEqual(stayer.weapon.stats);
    }
  });

  it('changes nothing but damage and fire rate, however often it is done', () => {
    for (let seed = 0; seed < HISTORIES; seed += 1) {
      const run = runWithHistory('crossbow', seed);
      const before = { ...run.weapon.stats };

      for (let swap = 0; swap < 10; swap += 1) {
        swapWeapon(run, 'lance', 0);
        swapWeapon(run, 'crossbow', 0);
      }
      const { damage, shotsPerSecond, ...others } = run.weapon.stats;
      const { damage: damageBefore, shotsPerSecond: rateBefore, ...othersBefore } = before;

      expect(others).toEqual(othersBefore);
      expect(damage).toBe(damageBefore + 20 * WEAPONS.crossbow.upgrades.damage!.baseAmount);
      expect(shotsPerSecond).toBeGreaterThanOrEqual(rateBefore);
      expect(shotsPerSecond).toBeLessThanOrEqual(WEAPONS.crossbow.upgrades.fireRate!.highest);
    }
  });

  it('gives the new weapon what the same gates would have given it', () => {
    for (let seed = 0; seed < HISTORIES; seed += 1) {
      for (const weapon of KINDS.slice(1)) {
        const swapper = runWithHistory('crossbow', seed);
        swapWeapon(swapper, weapon, 1);

        const native = createGame(seed, weapon);
        for (const { kind, level, isCursed } of swapper.weapon.taken) {
          takeUpgrade(native, kind, level, isCursed);
        }

        expect(swapper.weapon.kind).toBe(weapon);
        expect(swapper.weapon.stats).toEqual(native.weapon.stats);
        const limits = WEAPONS[weapon].upgrades;
        expect(swapper.weapon.stats.shotsPerVolley).toBeLessThanOrEqual(limits.shots!.highest);
        expect(swapper.weapon.stats.damage).toBeGreaterThanOrEqual(limits.damage!.lowest);
      }
    }
  });

  it('keeps upgrades the new weapon cannot use for a later one', () => {
    const run = createGame(1, 'crossbow');
    takeUpgrade(run, 'pierce', 1, false);
    swapWeapon(run, 'lance', 0);
    expect(run.weapon.stats.pierce).toBe(0);
    swapWeapon(run, 'chainBolt', 0);
    expect(run.weapon.stats.pierce).toBe(2);
  });

  it('brings a damage upgrade that shooting the gate makes bigger, four times at most', () => {
    const run = createGame(1);
    const pair = weaponPair(run, 'lance');
    pair.distance = 10;
    const amounts = [gateAmount(pair.left, 'crossbow')];

    for (let hit = 0; hit < 20; hit += 1) {
      strengthenGate(pair, -0.5, []);
      amounts.push(gateAmount(pair.left, 'crossbow'));
    }

    expect([...new Set(amounts)]).toEqual([9, 11, 13, 15, 17]);
    expect(isGateFull(pair.left, 'crossbow')).toBe(true);
  });

  it('happens when the gate is taken, and is reported with the weapon’s name', () => {
    const run = createGame(1);
    const events: GameEvent[] = [];
    takeArrivedGates([weaponPair(run, 'lance', 2)], run, -0.5, events);

    expect(run.weapon.kind).toBe('lance');
    expect(run.weapon.stats.damage).toBe(53);
    expect(run.weapon.stats.shotsPerSecond).toBeCloseTo(1.2 * 1.2);
    expect(events).toEqual([
      { type: 'gateTaken', kind: 'weapon', weapon: 'lance', amount: 13, x: -0.5 },
    ]);
    expect(offerText(events[0] as Extract<GameEvent, { type: 'gateTaken' }>)).toBe('Lance +13 damage');
  });

  it('brings damage twice, and says so, when the weapon cannot fire any faster', () => {
    const run = createGame(1);
    expect(chooseSecondBonus(run, 'lance')).toBe('fireRate');
    for (let taken = 0; taken < 12; taken += 1) {
      takeUpgrade(run, 'fireRate', 2, false);
    }
    expect(chooseSecondBonus(run, 'lance')).toBe('damage');

    const pair = weaponPair(run, 'lance');
    (pair.left as WeaponGate).secondBonus = 'damage';
    expect(gateAmount(pair.left, 'crossbow')).toBe(18);
    takeArrivedGates([pair], run, -0.5, []);

    expect(run.weapon.stats.damage).toBe(40 + 18);
  });

  it('leaves shots in flight as the weapon that fired them', () => {
    const run = createGame(1);
    run.nextWaveSeconds = Infinity;
    run.nextGateSeconds = Infinity;
    advanceGame(run, { targetX: 0 }, TICK_SECONDS);
    swapWeapon(run, 'lance', 0);
    advanceGame(run, { targetX: 0 }, TICK_SECONDS);

    expect(run.shots.map((shot) => shot.weapon)).toEqual(['crossbow']);
  });
});
