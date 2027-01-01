/** The bone sling: how its bones are slung, how they bounce and what they hit. */
import { describe, expect, it, vi } from 'vitest';
import { DEMONS, type Demon } from '../../src/rules/demons';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import type { Gate, GatePair } from '../../src/rules/gates';
import { createSeededRandom } from '../../src/rules/random';
import { STANDARD_RUN_SETUP } from '../../src/rules/runSetup';
import { isUseful } from '../../src/rules/upgrades';
import { behaviourOf, createVolley, WEAPONS, type Shot } from '../../src/rules/weapons';
import { RATTLE_GROWTH, STEEPEST_DRIFT } from '../../src/rules/weapons/boneSling';
import { SHOT_START_DISTANCE, TICK_SECONDS } from '../../src/rules/world';

const { baseStats } = WEAPONS.boneSling;

/** The bones of one volley of `count`, each in the middle of its slice by default. */
function volley(count: number, heroX = 0, hasSpecial = false, random = () => 0.5): Shot[] {
  const stats = { ...baseStats, shotsPerVolley: count };

  return createVolley('boneSling', hasSpecial, stats, heroX, random);
}

/**
 * The angle of the bones whose flight is followed here: round numbers, which stay
 * as they are when the weapon is tuned.
 */
const STEEP_DRIFT = 0.12;

/** A bone from the middle, which goes to the right. */
function oneBone(hasSpecial = false): Shot {
  return { ...volley(1, 0, hasSpecial)[0]!, drift: STEEP_DRIFT };
}

/** Moves a bone on by its own behaviour, far enough to cover `distance`. */
function fly(bone: Shot, distance: number): void {
  behaviourOf(bone).move(bone, distance / bone.speed, 0);
}

/** A run with no waves or gates, holding a sling that slings one bone. */
function slingRun(hasSpecial = false): GameState {
  const state = createGame(1, 'boneSling');
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.weapon.hasSpecial = hasSpecial;
  state.weapon.stats.shotsPerVolley = 1;
  return state;
}

/** Puts a brute with 1000 health down the corridor. */
function addDemon(state: GameState, distance: number, x: number): Demon {
  const demon: Demon = {
    id: state.nextDemonId,
    kind: 'brute',
    x,
    laneX: x,
    distance,
    health: 1000,
    fullHealth: 1000,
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
    weapon: 'boneSling',
  };
  state.gates.push(pair);
  return pair;
}

/** Slings one bone to the right at `STEEP_DRIFT` and plays on until it is gone. */
function slingOnce(state: GameState): void {
  advanceGame(state, { targetX: state.hero.x }, TICK_SECONDS);
  state.fireCooldownSeconds = Infinity;
  state.shots.forEach((bone) => {
    bone.drift = STEEP_DRIFT;
  });

  for (let step = 0; step < 900 && state.shots.length > 0; step += 1) {
    advanceGame(state, { targetX: state.hero.x }, TICK_SECONDS);
  }
  expect(state.shots).toEqual([]);
}

describe('a volley of bones', () => {
  it('leaves from where the hero stands, the same spray wherever that is', () => {
    const [atLeft, atRight] = [-0.9, 0.6].map((heroX) => volley(3, heroX));

    expect(atRight!.map((bone) => bone.x)).toEqual([0.6, 0.6, 0.6]);
    expect(atLeft!.map((bone) => bone.drift)).toEqual(atRight!.map((bone) => bone.drift));
  });

  it.each([
    // What chance gives, then the part of its own third that each bone flies in.
    [0, [-1, -1 / 3, 1 / 3]],
    [0.5, [-2 / 3, 0, 2 / 3]],
    [1, [-1 / 3, 1 / 3, 1]],
  ])('has a bone in every slice of the spray, where chance (%f) puts it', (chance, parts) => {
    const drifts = volley(3, 0, false, () => chance).map((bone) => bone.drift!);

    drifts.forEach((drift, index) => expect(drift).toBeCloseTo(parts[index]! * STEEPEST_DRIFT));
  });

  it('flies differently each time in a run, and the same again from the same seed', () => {
    const driftsOfRun = (seed: number): number[] => {
      const state = createGame(seed, 'boneSling');
      const drifts = new Set<number>();
      for (let step = 0; step < 150; step += 1) {
        advanceGame(state, { targetX: 0 }, TICK_SECONDS);
        // Only bones that have not yet turned at a wall.
        state.shots.filter((bone) => bone.distance < 4).forEach((bone) => drifts.add(bone.drift!));
      }
      return [...drifts];
    };

    expect(driftsOfRun(1).length).toBeGreaterThan(6);
    expect(driftsOfRun(1)).toEqual(driftsOfRun(1));
    expect(driftsOfRun(1)).not.toEqual(driftsOfRun(2));
  });

  it('is aimed by a chance of its own, not that of the waves, gates or bosses', () => {
    /** The next number of every source of chance, after a volley was slung or not. */
    const nextNumbers = (isSlung: boolean) => {
      const state = createGame(3, 'boneSling');
      state.fireCooldownSeconds = isSlung ? 0 : Infinity;
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      expect(state.shots.length > 0).toBe(isSlung);

      const { waveRandom, gateRandom, bossRandom, volleyRandom } = state;
      return {
        others: [waveRandom(), gateRandom(), bossRandom()],
        volley: volleyRandom(),
      };
    };
    const slung = nextNumbers(true);
    const held = nextNumbers(false);

    expect(slung.others).toEqual(held.others);
    expect(slung.volley).not.toBe(held.volley);
    // Nor does it follow the waves' sequence, which starts from the bare seed.
    expect(createGame(3).volleyRandom()).not.toBe(createSeededRandom(3)());
  });

  it('takes no chance from a weapon that is aimed', () => {
    const random = vi.fn(() => 0.5);

    createVolley('crossbow', true, WEAPONS.crossbow.baseStats, 0, random);
    expect(random).not.toHaveBeenCalled();
  });

  it('reaches out to the walls close to the hero', () => {
    // From the middle, the steepest bone gets to its wall about 5 units on.
    expect(1 / STEEPEST_DRIFT).toBeLessThanOrEqual(5);
  });
});

describe('the flight of a bone', () => {
  it.each([
    // Distance flown, then where that leaves a bone slung right from the middle.
    [5, 0.6, STEEP_DRIFT],
    [10, 0.8, -STEEP_DRIFT],
    [20, -0.4, -STEEP_DRIFT],
    [30, -0.4, STEEP_DRIFT],
  ])('reflects exactly off both walls, after %i', (distance, x, drift) => {
    const bone = oneBone();

    fly(bone, distance);

    expect(bone.x).toBeCloseTo(x);
    expect(bone.drift).toBeCloseTo(drift);
    expect(bone.distance).toBeCloseTo(SHOT_START_DISTANCE + distance);
  });

  it('takes the same path however long the steps are, and never leaves', () => {
    const inOne = volley(7, 0.9);
    const inMany = volley(7, 0.9);

    inOne.forEach((bone) => fly(bone, 40));
    for (const bone of inMany) {
      for (let step = 0; step < 400; step += 1) {
        fly(bone, 0.1);
        expect(Math.abs(bone.x)).toBeLessThanOrEqual(1);
      }
    }

    inMany.forEach((bone, index) => {
      expect(bone.x).toBeCloseTo(inOne[index]!.x);
      expect(bone.drift).toBeCloseTo(inOne[index]!.drift!);
    });
  });

  it('ends at the far end of the corridor', () => {
    const bone = oneBone();

    fly(bone, 20);
    expect(behaviourOf(bone).hasExpired(bone)).toBe(false);
    fly(bone, 100);
    expect(behaviourOf(bone).hasExpired(bone)).toBe(true);
  });
});

describe('what a bone hits', () => {
  it('hits a demon standing by a wall', () => {
    const state = slingRun();
    const demon = addDemon(state, SHOT_START_DISTANCE + 7.5, 0.88);

    slingOnce(state);

    expect(demon.health).toBe(1000 - baseStats.damage);
  });

  it('hits a demon after a bounce', () => {
    const state = slingRun();
    // Only the way back from the right wall passes here.
    const demon = addDemon(state, SHOT_START_DISTANCE + 12.5, 0.5);

    slingOnce(state);

    expect(demon.health).toBe(1000 - baseStats.damage);
  });

  it.each([
    [0, [true, false]],
    [1, [true, true]],
  ])('passes through as many demons as its pierce, %i', (pierce, hit) => {
    const state = slingRun();
    state.weapon.stats.pierce = pierce;
    const demons = [3, 6].map((along) =>
      addDemon(state, SHOT_START_DISTANCE + along, STEEP_DRIFT * along),
    );

    slingOnce(state);

    expect(demons.map((demon) => demon.health < 1000)).toEqual(hit);
  });

  it('strengthens the side of a gate that it reaches after its bounce', () => {
    const state = slingRun();
    // Gates come nearer: they meet 18 or so along, on the way back past the middle.
    const pair = addGates(state, 24);

    slingOnce(state);

    expect(pair.left.hits).toBe(2);
    expect(pair.right.hits).toBe(0);
  });
});

describe('a bone by the full side of a gate', () => {
  it('is not stopped by the other side as it crosses over', () => {
    const state = slingRun();
    const pair = addGates(state, 1.3);
    pair.right.level = 99;
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    state.fireCooldownSeconds = Infinity;
    // It meets the full side just right of the middle, and is over it a step later.
    state.shots.forEach((bone) => Object.assign(bone, { x: 0.1, drift: -STEEP_DRIFT }));

    for (let step = 0; step < 6; step += 1) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    }

    expect(state.shots).toHaveLength(1);
    expect(state.shots[0]!.x).toBeLessThan(0);
    expect(pair.left.hits).toBe(0);
  });
});

describe('the reach of a bone', () => {
  it.each([
    [0.045, true],
    [0.075, false],
  ])('is a little wider than a bolt’s: %f past its edge, hit is %s', (beyond, isHit) => {
    const state = slingRun();
    // The bone is shot straight up the middle here, so that only its width counts.
    const demon = addDemon(state, 6, DEMONS.brute.radius + beyond);
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    state.fireCooldownSeconds = Infinity;
    state.shots.forEach((bone) => Object.assign(bone, { x: 0, drift: 0 }));

    for (let step = 0; step < 40; step += 1) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    }

    expect(demon.health < 1000).toBe(isHit);
  });
});

describe('Rattled bones', () => {
  it('hit 40% harder, as the README says', () => {
    expect(RATTLE_GROWTH).toBe(1.4);
  });

  it('hit harder after each bounce, and only then', () => {
    const bone = oneBone(true);

    fly(bone, 5);
    expect(bone.damage).toBeCloseTo(baseStats.damage);
    fly(bone, 5);
    expect(bone.damage).toBeCloseTo(baseStats.damage * RATTLE_GROWTH);
    // Two bounces in this one step.
    fly(bone, 40);
    expect(bone.damage).toBeCloseTo(baseStats.damage * RATTLE_GROWTH ** 3);
  });

  it('count their bounces, for the drawing to show', () => {
    const rattled = oneBone(true);
    const plain = oneBone();

    for (const bone of [rattled, plain]) {
      fly(bone, 10);
      fly(bone, 40);
    }

    expect(rattled.bounces).toBe(3);
    expect(plain.bounces).toBeUndefined();
  });

  it('do that much to a demon after a bounce', () => {
    const state = slingRun(true);
    const demon = addDemon(state, SHOT_START_DISTANCE + 12.5, 0.5);

    slingOnce(state);

    expect(1000 - demon.health).toBeCloseTo(baseStats.damage * RATTLE_GROWTH);
  });

  it('keep what a gate took off them, with the Thin veil', () => {
    const state = slingRun(true);
    state.setup = { ...STANDARD_RUN_SETUP, gatePassShare: 0.5 };
    addGates(state, 4);
    const demon = addDemon(state, SHOT_START_DISTANCE + 12.5, 0.5);

    slingOnce(state);

    expect(1000 - demon.health).toBeCloseTo(baseStats.damage * 0.5 * RATTLE_GROWTH);
  });

  it('are not slung without the special', () => {
    const bone = oneBone();

    fly(bone, 30);

    expect(bone.damage).toBe(baseStats.damage);
  });
});

describe('the upgrades of a bone sling', () => {
  it('add bones up to six, so that a crowd of them never fills the corridor', () => {
    expect(WEAPONS.boneSling.upgrades.shots!.highest).toBe(6);
  });

  const kinds = ['damage', 'fireRate', 'shots', 'pierce'] as const;

  it.each(kinds)('include a use for %s', (kind) => {
    expect(isUseful(slingRun(), kind)).toBe(true);
  });
});
