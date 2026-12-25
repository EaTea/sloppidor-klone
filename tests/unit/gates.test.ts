import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import {
  createGatePair,
  gateAmount,
  offerableKinds,
  type GatePair,
  type UpgradeGate,
} from '../../src/rules/gates';
import { createSeededRandom } from '../../src/rules/random';
import { upgradeSizes, type UpgradeKind } from '../../src/rules/upgrades';
import type { Spawn } from '../../src/rules/waves';
import type { Shot } from '../../src/rules/weapons';
import { FAR_DISTANCE, HERO_MAX_HEALTH, TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves, gates or new shots, so a test controls everything in it. */
function emptyRun(): GameState {
  const state = createGame(1);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  return state;
}

/** A gate nobody has shot yet. */
function gate(kind: UpgradeKind, changes: Partial<Omit<UpgradeGate, 'kind'>> = {}): UpgradeGate {
  return { kind, level: 0, hits: 0, isCursed: false, ...changes };
}

/** Puts a pair of gates straight into the corridor: damage left, shots right. */
function addPair(state: GameState, distance: number, changes: Partial<GatePair> = {}): GatePair {
  const pair: GatePair = {
    distance,
    hitsPerLevel: 7,
    left: gate('damage'),
    right: gate('shots'),
    weapon: 'crossbow',
    ...changes,
  };
  state.gates.push(pair);
  return pair;
}

/** Puts a brute, which survives any one test shot, into the right half. */
function addBrute(state: GameState, distance: number): Demon {
  const demon: Demon = {
    id: state.nextDemonId,
    kind: 'brute',
    x: 0.3,
    laneX: 0.3,
    distance,
    health: DEMONS.brute.health,
    fullHealth: DEMONS.brute.health,
    phase: 0,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** Puts a shot straight into the corridor, in the right half unless moved. */
function addShot(state: GameState, changes: Partial<Shot> = {}): Shot {
  const shot: Shot = {
    x: 0.3,
    distance: 0.5,
    speed: 42,
    damage: 10,
    piercesLeft: 0,
    hitDemonIds: [],
    weapon: 'crossbow',
    ...changes,
  };
  state.shots.push(shot);
  return shot;
}

/** Runs a number of steps with the hero heading for `targetX`. */
function steps(state: GameState, count: number, targetX = 0): GameEvent[] {
  return Array.from({ length: count }, () =>
    advanceGame(state, { targetX }, TICK_SECONDS),
  ).flat();
}

/** Lets a pair that is about to arrive do so, with the hero on one side. */
function arrive(state: GameState, heroX: number): GameEvent[] {
  state.hero.x = heroX;
  return steps(state, 1, heroX);
}

describe('gate schedule', () => {
  it('sends the first pair at 7 s and another every 11 s, moving 9 a second', () => {
    const state = createGame(1);
    state.nextWaveSeconds = Infinity;

    steps(state, 7 * 60 - 1);
    expect(state.gates).toEqual([]);
    steps(state, 1);
    expect(state.gates).toHaveLength(1);
    expect(state.gates[0]!.distance).toBeCloseTo(FAR_DISTANCE - 9 * TICK_SECONDS, 8);

    steps(state, 60);
    expect(state.gates[0]!.distance).toBeCloseTo(FAR_DISTANCE - 9 - 9 * TICK_SECONDS, 8);

    steps(state, 10 * 60 - 1);
    expect(state.gatePairNumber).toBe(1);
    steps(state, 1);
    expect(state.gatePairNumber).toBe(2);
  });

  it('needs 5 + 2 x the pair number hits for a level', () => {
    const run = emptyRun();

    for (const [number, hits] of [[1, 7], [2, 9], [6, 17]] as const) {
      expect(createGatePair(number, run, createSeededRandom(1)).hitsPerLevel).toBe(hits);
    }
  });

  it('offers damage and shots first, on either side', () => {
    const lefts = new Set<UpgradeKind>();

    for (let seed = 0; seed < 100; seed += 1) {
      const pair = createGatePair(1, emptyRun(), createSeededRandom(seed));

      expect([pair.left.kind, pair.right.kind].sort()).toEqual(['damage', 'shots']);
      expect(pair.left.isCursed || pair.right.isCursed).toBe(false);
      lefts.add(pair.left.kind as UpgradeKind);
    }
    expect(lefts.size).toBe(2);
  });

  it('never offers the same kind on both sides', () => {
    for (let seed = 0; seed < 500; seed += 1) {
      const run = emptyRun();
      run.hero.health = seed % 2 === 0 ? 100 : 40;
      run.weapon.stats.pierce = seed % 3 === 0 ? 6 : 0;
      run.weapon.stats.shotsPerVolley = seed % 5 === 0 ? 9 : 1;
      run.weapon.stats.shotsPerSecond = seed % 7 === 0 ? 16 : 4.5;
      const pair = createGatePair(2 + (seed % 8), run, createSeededRandom(seed));

      expect(pair.left.kind).not.toBe(pair.right.kind);
    }
  });

  it('curses only damage and fire rate, from the third pair, about 30% of the time', () => {
    const run = emptyRun();
    run.hero.health = 50;
    let cursed = 0;
    let curseable = 0;

    for (let seed = 0; seed < 2000; seed += 1) {
      const second = createGatePair(2, run, createSeededRandom(seed));
      expect(second.left.isCursed || second.right.isCursed).toBe(false);

      const third = createGatePair(3, run, createSeededRandom(seed));
      for (const side of [third.left, third.right]) {
        if (side.kind === 'damage' || side.kind === 'fireRate') {
          curseable += 1;
          cursed += side.isCursed ? 1 : 0;
        } else {
          expect(side.isCursed).toBe(false);
        }
      }
    }
    expect(cursed / curseable).toBeGreaterThan(0.26);
    expect(cursed / curseable).toBeLessThan(0.34);
  });
});

describe('which kinds are offered', () => {
  it('leaves out health above 85 and offers it at 85', () => {
    const run = emptyRun();
    run.hero.health = 86;
    expect(offerableKinds(run)).toEqual(['damage', 'fireRate', 'shots', 'pierce']);

    run.hero.health = 85;
    expect(offerableKinds(run)).toContain('health');
  });

  it.each([
    ['fireRate', { shotsPerSecond: 16 }],
    ['shots', { shotsPerVolley: 9 }],
    ['pierce', { pierce: 6 }],
  ] as const)('leaves out %s at its limit', (kind, stats) => {
    const run = emptyRun();
    Object.assign(run.weapon.stats, stats);

    expect(offerableKinds(run)).not.toContain(kind);
  });

  it('adds health to damage when nothing else is left', () => {
    const run = emptyRun();
    Object.assign(run.weapon.stats, { shotsPerSecond: 16, shotsPerVolley: 9, pierce: 6 });

    expect(offerableKinds(run)).toEqual(['damage', 'health']);
    const pair = createGatePair(4, run, createSeededRandom(1));
    expect([pair.left.kind, pair.right.kind].sort()).toEqual(['damage', 'health']);
  });
});

describe('gate values', () => {
  it.each([
    ['damage', 3, 7, 4],
    ['fireRate', 12, 28, 4],
    ['shots', 1, 2, 1],
    ['pierce', 1, 2, 1],
    ['health', 15, 35, 4],
  ] as const)('%s goes from %i to %i over %i levels', (kind, base, top, levels) => {
    expect(gateAmount(gate(kind), 'crossbow')).toBe(base);
    expect(gateAmount(gate(kind, { level: levels }), 'crossbow')).toBe(top);
    expect(upgradeSizes('crossbow', kind).maxLevel).toBe(levels);
  });

  it.each([
    ['damage', [-3, -2, 5]],
    ['fireRate', [-12, -8, 20]],
  ] as const)('a cursed %s gate improves with every level', (kind, expectedAmounts) => {
    const amounts = [0, 1, 2].map((level) => gateAmount(gate(kind, { level, isCursed: true }), 'crossbow'));

    expect(amounts).toEqual(expectedAmounts);
  });
});

describe('taking a gate', () => {
  it.each([
    [-0.5, 'damage', 3],
    [0, 'shots', 1],
    [0.5, 'shots', 1],
  ] as const)('with the hero at %f takes %s', (heroX, kind, amount) => {
    const state = emptyRun();
    addPair(state, 0.1);
    const events = arrive(state, heroX);

    expect(events).toEqual([{ type: 'gateTaken', kind, weapon: 'crossbow', amount, x: heroX }]);
    expect(state.gates).toEqual([]);
    expect(state.weapon.stats.damage).toBe(kind === 'damage' ? 13 : 10);
    expect(state.weapon.stats.shotsPerVolley).toBe(kind === 'shots' ? 2 : 1);
  });

  it.each([
    ['damage', { isCursed: true }, 'damage', 10, 7],
    ['damage', { isCursed: true }, 'damage', 6, 5],
    ['fireRate', {}, 'shotsPerSecond', 8, 8.96],
    ['fireRate', {}, 'shotsPerSecond', 11, 11.2],
    ['fireRate', { isCursed: true }, 'shotsPerSecond', 2.1, 2],
    ['shots', { level: 1 }, 'shotsPerVolley', 4, 5],
    ['pierce', { level: 1 }, 'pierce', 1, 2],
  ] as const)('%s %o turns %s %f into %f', (kind, changes, stat, before, after) => {
    const state = emptyRun();
    state.weapon.stats[stat] = before;
    addPair(state, 0.1, { left: gate(kind, changes) });
    arrive(state, -0.5);

    expect(state.weapon.stats[stat]).toBeCloseTo(after, 10);
  });

  it('heals, but not beyond 100', () => {
    for (const [before, after] of [[40, 55], [95, 100]] as const) {
      const state = emptyRun();
      state.hero.health = before;
      addPair(state, 0.1, { left: gate('health') });
      arrive(state, -0.5);

      expect(state.hero.health).toBe(after);
    }
  });

  it('starts a run with full health', () => {
    expect(createGame(1).hero.health).toBe(100);
  });
});

describe('shooting a gate', () => {
  it('absorbs shots and gains a level after enough of them', () => {
    const state = emptyRun();
    const pair = addPair(state, 20);
    const events: GameEvent[] = [];

    for (let hit = 1; hit <= 7; hit += 1) {
      addShot(state, { x: -0.3, distance: pair.distance - 0.3 });
      events.push(...steps(state, 1));
      expect(state.shots).toEqual([]);
    }

    expect(pair.left).toEqual(gate('damage', { level: 1 }));
    expect(pair.right).toEqual(gate('shots'));
    expect(events).toEqual([
      {
        type: 'gateLevelledUp',
        kind: 'damage',
        weapon: 'crossbow',
        amount: 4,
        x: -0.3,
        distance: expect.any(Number),
      },
    ]);
  });

  it('counts a shot down the middle for the right side', () => {
    const state = emptyRun();
    const pair = addPair(state, 1);
    addShot(state, { x: 0 });
    steps(state, 1);

    expect([pair.left.hits, pair.right.hits]).toEqual([0, 1]);
  });

  it('lets shots through a full side', () => {
    const state = emptyRun();
    const pair = addPair(state, 1, { right: gate('shots', { level: 1 }) });
    const brute = addBrute(state, 1.1);
    addShot(state);
    steps(state, 1);

    expect(brute.health).toBe(80);
    expect(pair.right.hits).toBe(0);
  });

  it('does not shield a demon just in front of it', () => {
    const state = emptyRun();
    const pair = addPair(state, 1);
    const brute = addBrute(state, 0.9);
    addShot(state);
    steps(state, 1);

    expect(brute.health).toBe(80);
    expect(pair.right.hits).toBe(0);
  });

  it('shields a demon just behind it', () => {
    const state = emptyRun();
    const pair = addPair(state, 1);
    const brute = addBrute(state, 1.1);
    addShot(state);
    steps(state, 1);

    expect(brute.health).toBe(90);
    expect(pair.right.hits).toBe(1);
    expect(state.shots).toEqual([]);
  });

  it('stops a piercing shot after it has gone through the demon in front', () => {
    const state = emptyRun();
    const pair = addPair(state, 1);
    const front = addBrute(state, 0.9);
    const behind = addBrute(state, 1.1);
    addShot(state, { piercesLeft: 5 });
    steps(state, 1);

    expect([front.health, behind.health]).toEqual([80, 90]);
    expect(pair.right.hits).toBe(1);
    expect(state.shots).toEqual([]);
  });

  it('is missed by a shot well past it', () => {
    const state = emptyRun();
    const pair = addPair(state, 5);
    addShot(state, { distance: 6 });
    steps(state, 1);

    expect(pair.right.hits).toBe(0);
    expect(state.shots).toHaveLength(1);
  });

  it('counts a hit made in the step the pair arrives', () => {
    const state = emptyRun();
    addPair(state, 0.1, { hitsPerLevel: 1 });
    addShot(state, { distance: 0.2 });
    const events = arrive(state, 0.3);

    expect(events.map((event) => event.type)).toEqual(['gateLevelledUp', 'gateTaken']);
    expect(state.weapon.stats.shotsPerVolley).toBe(3);
  });
});

describe('gates and waves', () => {
  /** Every spawn scheduled in 60 s of a run, with or without gates. */
  const schedule = (withGates: boolean): Spawn[] => {
    const state = createGame(9);
    if (!withGates) {
      state.nextGateSeconds = Infinity;
    }
    const seen = new Set<Spawn>();

    for (let count = 0; count < 60 * 60; count += 1) {
      // Kept alive, so that the run does not end before the minute is up.
      state.hero.health = HERO_MAX_HEALTH;
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      state.pendingSpawns.forEach((spawn) => seen.add(spawn));
    }
    return [...seen];
  };

  it('leaves the wave schedule of a seed unchanged', () => {
    expect(schedule(true).length).toBeGreaterThan(50);
    expect(schedule(true)).toEqual(schedule(false));
  });

  it('gives the same gates for the same seed', () => {
    const offers = (seed: number): string[] => {
      const state = createGame(seed);
      return Array.from({ length: 6 }, (_unused, index) => {
        const pair = createGatePair(index + 2, state, state.gateRandom);
        return `${pair.left.kind} ${pair.right.kind}`;
      });
    };

    expect(offers(5)).toEqual(offers(5));
    expect(offers(5)).not.toEqual(offers(6));
  });
});
