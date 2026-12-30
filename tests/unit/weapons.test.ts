/** What each weapon beyond the crossbow does, and the upgrades each is offered. */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { createGatePair, offerableKinds, type Gate, type GatePair } from '../../src/rules/gates';
import { createSeededRandom } from '../../src/rules/random';
import {
  applyUpgrade,
  canBeCursed,
  isUseful,
  UPGRADE_KINDS,
  upgradeSizes,
} from '../../src/rules/upgrades';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { BASE_JUMPS } from '../../src/rules/weapons/chainBolt';
import { FLASK_RANGE } from '../../src/rules/weapons/fireFlask';
import { TICK_SECONDS } from '../../src/rules/world';
import { parseWeapon } from '../../src/weaponChoice';

const KINDS = Object.keys(WEAPONS) as WeaponKind[];

/** A run with no waves or gates, holding a weapon that is ready to fire once. */
function emptyRun(weapon: WeaponKind): GameState {
  const state = createGame(1, weapon);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  return state;
}

/** Puts a demon down the corridor. It walks unless `health` kills it first. */
function addDemon(
  state: GameState,
  distance: number,
  x = 0,
  kind: DemonKind = 'brute',
  health: number = DEMONS[kind].health,
): Demon {
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x,
    laneX: x,
    distance,
    health,
    fullHealth: health,
    phase: 0,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** A pair of unshot damage gates. */
function addGates(state: GameState, distance: number): GatePair {
  const gate: Gate = { kind: 'damage', level: 0, hits: 0, isCursed: false };
  const pair: GatePair = {
    distance,
    hitsPerLevel: 100,
    left: { ...gate },
    right: { ...gate },
    weapon: state.weapon.kind,
  };
  state.gates.push(pair);
  return pair;
}

/** Fires exactly one volley and plays on until its shots are gone. */
function fireOnce(state: GameState): GameEvent[] {
  const events = advanceGame(state, { targetX: state.hero.x }, TICK_SECONDS);
  state.fireCooldownSeconds = Infinity;

  for (let step = 0; step < 600 && state.shots.length > 0; step += 1) {
    events.push(...advanceGame(state, { targetX: state.hero.x }, TICK_SECONDS));
  }
  return events;
}

/** The ids of the demons hit, in order. */
function hitIds(events: readonly GameEvent[]): number[] {
  return events.flatMap((event) =>
    event.type === 'demonHit' || event.type === 'demonKilled' ? [event.demonId] : [],
  );
}

describe('scattergun', () => {
  it('fans its pellets out evenly to both sides and keeps them in the corridor', () => {
    for (const heroX of [0, 0.9, -0.9]) {
      const state = emptyRun('scattergun');
      state.hero.x = heroX;
      advanceGame(state, { targetX: heroX }, TICK_SECONDS);
      state.fireCooldownSeconds = Infinity;

      expect(state.shots).toHaveLength(6);
      const drifts = state.shots.map((shot) => shot.drift!);
      expect(drifts[0]).toBeLessThan(0);
      expect(drifts[5]).toBeCloseTo(-drifts[0]!, 10);

      while (state.shots.length > 0) {
        for (const shot of state.shots) {
          expect(Math.abs(shot.x)).toBeLessThanOrEqual(1);
        }
        advanceGame(state, { targetX: heroX }, TICK_SECONDS);
      }
    }
  });

  it('hits one close demon with every pellet', () => {
    const state = emptyRun('scattergun');
    const demon = addDemon(state, 1.5);

    expect(hitIds(fireOnce(state))).toHaveLength(6);
    expect(demon.health).toBe(90 - 6 * 12);
  });

  it('reaches not quite halfway down the corridor', () => {
    const hitsAt = (distance: number): number => {
      const state = emptyRun('scattergun');
      addDemon(state, distance, 0, 'brute', 1000);
      return hitIds(fireOnce(state)).length;
    };

    // Numbers, not `SCATTER_RANGE`: a shorter reach felt weak when played.
    expect(hitsAt(18)).toBeGreaterThan(0);
    expect(hitsAt(22)).toBe(0);
  });

  it('adds pellets, not width, with the shots upgrade', () => {
    const widest = (pellets: number): number => {
      const state = emptyRun('scattergun');
      state.weapon.stats.shotsPerVolley = pellets;
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      expect(state.shots).toHaveLength(pellets);
      return Math.max(...state.shots.map((shot) => shot.drift!));
    };

    expect(widest(10)).toBeCloseTo(widest(6), 10);
  });
});

describe('lance', () => {
  it('goes through a whole column', () => {
    const state = emptyRun('lance');
    const column = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30].map((distance) => addDemon(state, distance));

    expect(hitIds(fireOnce(state))).toEqual(column.map((demon) => demon.id));
  });

  it('is still stopped by an unfinished gate, counting several hits on it', () => {
    const state = emptyRun('lance');
    const pair = addGates(state, 10);
    const behind = addDemon(state, 20);
    fireOnce(state);

    expect(behind.health).toBe(90);
    expect(pair.right.hits).toBe(4);
  });
});

describe('fire flask', () => {
  it('goes straight ahead and bursts on the first demon it meets', () => {
    const state = emptyRun('fireFlask');
    const second = addDemon(state, 20, 0, 'grunt', 1000);
    const first = addDemon(state, 10, 0, 'grunt', 1000);
    const events = fireOnce(state);
    const [burst] = events.filter((event) => event.type === 'shotBurst');

    expect(hitIds(events)).toEqual([first.id]);
    expect(burst?.x).toBe(0);
    expect(burst?.distance).toBeLessThan(10);
    expect(second.health).toBe(1000);
  });

  it('never turns towards a demon that is not ahead', () => {
    const state = emptyRun('fireFlask');
    addDemon(state, 10, 0.6);
    const events = fireOnce(state);

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'shotBurst', x: 0, distance: FLASK_RANGE }),
    );
    expect(hitIds(events)).toEqual([]);
  });

  it('bursts over an area, wider with each upgrade', () => {
    const caught = (upgrades: number): number => {
      const state = emptyRun('fireFlask');
      state.weapon.stats.pierce = upgrades;
      addDemon(state, 10, 0, 'grunt', 1000);
      // Abreast of the target, ever farther out.
      for (const x of [0.3, 0.6, 0.85]) {
        addDemon(state, 10, x, 'grunt', 1000);
      }
      return hitIds(fireOnce(state)).length;
    };

    expect(caught(0)).toBe(2);
    expect(caught(5)).toBe(3);
  });

  it('bursts against an unfinished gate, reaching nothing behind it', () => {
    const state = emptyRun('fireFlask');
    const pair = addGates(state, 10);
    // Beside the flask's path, so that the gate is the first thing it meets.
    const inFront = addDemon(state, 8.5, 0.25, 'grunt', 1000);
    const behind = addDemon(state, 10.5, 0.25, 'grunt', 1000);
    const [burst] = fireOnce(state).filter((event) => event.type === 'shotBurst');

    expect(burst?.distance).toBeLessThan(10);
    expect(pair.left.hits + pair.right.hits).toBeGreaterThan(0);
    expect(inFront.health).toBeLessThan(1000);
    expect(behind.health).toBe(1000);
  });

  it.each([
    [0, [-0.28, 0, 0.28]],
    [0.8, [0.34, 0.62, 0.9]],
  ])('throws three flasks side by side from %f, all inside the walls', (heroX, lanes) => {
    const state = emptyRun('fireFlask');
    state.weapon.stats.shotsPerVolley = 3;
    state.hero.x = heroX;
    const bursts = fireOnce(state).flatMap((event) => (event.type === 'shotBurst' ? [event] : []));

    expect(bursts).toHaveLength(3);
    for (const [index, burst] of bursts.entries()) {
      expect(burst.x).toBeCloseTo(lanes[index]!, 8);
      expect(burst.distance).toBeCloseTo(30, 8);
    }
  });

  it('goes off when it brushes a demon, but not when it passes clear of one', () => {
    for (const [x, distance] of [[0.2, 10], [0.23, 30]] as const) {
      const state = emptyRun('fireFlask');
      addDemon(state, 10, x, 'grunt', 1000);
      const [burst] = fireOnce(state).filter((event) => event.type === 'shotBurst');

      expect(Math.abs(burst!.distance - distance)).toBeLessThan(2);
    }
  });
});

describe('chain bolt', () => {
  /** The demons jumped to, as the distances of the jumps' ends. */
  const jumps = (events: readonly GameEvent[]) =>
    events.flatMap((event) => (event.type === 'shotJumped' ? [event] : []));

  it('jumps to the nearest in turn, each jump from where the last ended', () => {
    const state = emptyRun('chainBolt');
    // Added out of order: nearness to the last one struck is what counts.
    const third = addDemon(state, 11);
    const first = addDemon(state, 5);
    const second = addDemon(state, 8);
    addDemon(state, 14);
    const events = fireOnce(state);

    expect(BASE_JUMPS).toBe(2);
    expect(hitIds(events)).toEqual([first.id, second.id, third.id]);
    const [one, two] = jumps(events);
    expect(two!.from).toEqual(one!.to);
  });

  it('jumps once more for each upgrade', () => {
    const state = emptyRun('chainBolt');
    state.weapon.stats.pierce = 2;
    [5, 8, 11, 14, 17, 20].forEach((distance) => addDemon(state, distance));

    expect(hitIds(fireOnce(state))).toHaveLength(1 + BASE_JUMPS + 2);
  });

  it('does not jump beyond its reach', () => {
    const state = emptyRun('chainBolt');
    addDemon(state, 5);
    addDemon(state, 15);
    addDemon(state, 5, 0.8);

    expect(jumps(fireOnce(state))).toEqual([]);
  });

  it('cannot jump to a demon behind an unfinished gate', () => {
    const state = emptyRun('chainBolt');
    addGates(state, 7);
    addDemon(state, 5);
    const behind = addDemon(state, 8);
    fireOnce(state);

    expect(behind.health).toBe(90);
  });
});

describe('upgrades of each weapon', () => {
  it('suit damage and shots, which the first pair always offers', () => {
    for (const kind of KINDS) {
      const run = emptyRun(kind);

      expect(isUseful(run, 'damage')).toBe(true);
      expect(isUseful(run, 'shots')).toBe(true);
    }
  });

  it('leave out pierce for the lance', () => {
    expect(offerableKinds(emptyRun('lance'))).toEqual(['damage', 'fireRate', 'shots']);
  });

  it.each(KINDS)('of the %s change a stat on every gate offered, over many seeds', (weapon) => {
    for (let seed = 0; seed < 200; seed += 1) {
      const run = emptyRun(weapon);
      const random = createSeededRandom(seed);

      // A long run that takes every offer, so that stats reach their limits.
      for (let pairNumber = 1; pairNumber <= 60; pairNumber += 1) {
        run.hero.health = random() < 0.5 ? 40 : 100;
        const offered = offerableKinds(run);
        const useful = UPGRADE_KINDS.filter((kind) => isUseful(run, kind));
        expect(offered.length).toBeGreaterThanOrEqual(2);
        // Health is the only thing ever offered for want of anything better.
        expect(offered.filter((kind) => kind !== 'health')).toEqual(
          useful.filter((kind) => kind !== 'health'),
        );

        const pair = createGatePair(pairNumber, run, random);
        const gate = random() < 0.5 ? pair.left : pair.right;
        // Weapons and specials have tests of their own (arsenal.test.ts).
        if (gate.kind === 'weapon' || gate.kind === 'special') {
          continue;
        }
        const before = JSON.stringify(run.weapon.stats);
        applyUpgrade(run, gate.kind, upgradeSizes(weapon, gate.kind).baseAmount);
        if (gate.kind !== 'health') {
          expect(JSON.stringify(run.weapon.stats)).not.toBe(before);
          const limit = WEAPONS[weapon].upgrades[gate.kind]!.highest;
          const stat = { damage: 'damage', fireRate: 'shotsPerSecond', shots: 'shotsPerVolley', pierce: 'pierce' } as const;
          expect(run.weapon.stats[stat[gate.kind]]).toBeLessThanOrEqual(limit);
        }
      }
    }
  });

  it.each(KINDS)('never let a penalty improve the %s', (weapon) => {
    for (const kind of UPGRADE_KINDS.filter(canBeCursed)) {
      const stat = kind === 'damage' ? 'damage' : 'shotsPerSecond';
      const { lowest } = WEAPONS[weapon].upgrades[kind as 'damage' | 'fireRate']!;
      const { baseAmount, amountPerLevel } = upgradeSizes(weapon, kind);

      // A penalty shrinks with each level and is still a penalty at level 1.
      expect(baseAmount).toBeGreaterThan(amountPerLevel);
      for (const before of [lowest / 2, lowest, lowest * 1.05, lowest * 3]) {
        const run = emptyRun(weapon);
        run.weapon.stats[stat] = before;
        applyUpgrade(run, kind, -baseAmount);

        expect(run.weapon.stats[stat]).toBeLessThanOrEqual(before);
        expect(run.weapon.stats[stat]).toBeGreaterThanOrEqual(Math.min(before, lowest));
      }
    }
  });

  it.each(KINDS)('start the %s inside its limits', (weapon) => {
    const { baseStats, upgrades } = WEAPONS[weapon];

    expect(baseStats.damage).toBeGreaterThan(upgrades.damage!.lowest);
    expect(baseStats.shotsPerSecond).toBeGreaterThan(upgrades.fireRate!.lowest);
    expect(baseStats.shotsPerSecond).toBeLessThan(upgrades.fireRate!.highest);
  });
});

describe('gate hits', () => {
  it('can gain a level from part hits, and several from one heavy shot', () => {
    const state = emptyRun('lance');
    const pair = addGates(state, 10);
    pair.hitsPerLevel = 1.5;
    const levels = fireOnce(state).filter((event) => event.type === 'gateLevelledUp');

    expect(levels).toHaveLength(2);
    expect(pair.right.level).toBe(2);
    expect(pair.right.hits).toBeCloseTo(1, 10);
  });
});

describe('parseWeapon', () => {
  it.each(KINDS)('reads %s from the address', (kind) => {
    expect(parseWeapon(`?seed=1&weapon=${kind}`)).toBe(kind);
  });

  it.each(['', '?weapon=', '?weapon=Lance', '?weapon=bazooka', '?weapon=toString'])(
    'gives null for "%s"',
    (query) => {
      expect(parseWeapon(query)).toBeNull();
    },
  );
});

describe('one volley against an unfinished gate', () => {
  // Pellets fan out over both sides of a pair, so the sides are added up.
  it.each([
    ['crossbow', 1],
    ['scattergun', 6 * 2],
    ['lance', 4],
    ['fireFlask', 3.5],
    ['chainBolt', 1.8],
    ['graveSickle', 2 * 5],
    ['funeralBell', 6],
    ['boneSling', 2 * 2],
  ] as const)('from the %s counts as %f hits', (weapon, hits) => {
    const state = emptyRun(weapon);
    const pair = addGates(state, 9);
    fireOnce(state);

    expect(pair.left.hits + pair.right.hits).toBeCloseTo(hits, 8);
  });
});

describe('the upgrade beside a weapon or a special', () => {
  it('is never health for a healthy hero, even with every other stat at its limit', () => {
    const state = emptyRun('crossbow');
    const { fireRate, shots, pierce } = WEAPONS.crossbow.upgrades;
    state.weapon.stats.shotsPerSecond = fireRate!.highest;
    state.weapon.stats.shotsPerVolley = shots!.highest;
    state.weapon.stats.pierce = pierce!.highest;
    let pairsSeen = 0;

    for (let seed = 0; seed < 300; seed += 1) {
      const pair = createGatePair(20, state, createSeededRandom(seed));
      const kinds = [pair.left.kind, pair.right.kind];
      if (kinds.includes('weapon') || kinds.includes('special')) {
        pairsSeen += 1;
        expect(kinds).toContain('damage');
      }
    }
    expect(pairsSeen).toBeGreaterThan(50);
  });
});
