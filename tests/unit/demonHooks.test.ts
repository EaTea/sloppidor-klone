/**
 * The hooks a demon uses to differ from the others. Each test lends some to a
 * kind that has none of its own and takes them back, so that it tests the hook
 * and not a demon; specialDemons.test.ts tests the demons that use them.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind, type DemonType } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { STANDARD_DEMON_TRAITS } from '../../src/rules/demons/shared';
import type { Shot } from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';

const ORIGINAL_DEMONS = { ...DEMONS };

afterEach(() => {
  Object.assign(DEMONS, ORIGINAL_DEMONS);
});

/** Gives a kind some hooks until the test ends. The real entry is not touched. */
function lend(kind: DemonKind, hooks: Partial<DemonType>): void {
  DEMONS[kind] = { ...ORIGINAL_DEMONS[kind], ...hooks };
}

/** A run with no waves, gates or new shots, so a test controls everything in it. */
function emptyRun(): GameState {
  const state = createGame(1);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  return state;
}

/** Puts a demon of a kind straight into the corridor. */
function addDemon(state: GameState, kind: DemonKind, distance: number, x = 0): Demon {
  const { health } = DEMONS[kind];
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

/** Puts a shot straight into the corridor. */
function addShot(state: GameState, changes: Partial<Shot> = {}): void {
  state.shots.push({
    x: 0,
    distance: 0.5,
    speed: 42,
    damage: 10,
    piercesLeft: 0,
    hitDemonIds: [],
    weapon: 'crossbow',
    ...changes,
  });
}

/** One step with the hero heading for `targetX`. */
function step(state: GameState, targetX = 0): GameEvent[] {
  return advanceGame(state, { targetX }, TICK_SECONDS);
}

/** Two runners, one each side of where their parent died. */
const splitInTwo: NonNullable<DemonType['spawnsOnDeath']> = (parent) =>
  [-0.2, 0.2].map((aside) => ({
    kind: 'runner',
    x: parent.x + aside,
    distance: parent.distance,
    health: 3,
    phase: 1,
  }));

describe('walking', () => {
  it('is done by the kind, which is told the time and where the hero is', () => {
    const moments: unknown[] = [];
    lend('grunt', {
      walk: (demon, moment) => {
        moments.push({ ...moment });
        demon.distance -= 1;
        demon.x = 0.4;
      },
    });
    const state = emptyRun();
    const demon = addDemon(state, 'grunt', 10);
    step(state, 0.9);

    expect([demon.distance, demon.x]).toEqual([9, 0.4]);
    expect(moments).toEqual([
      {
        elapsedSeconds: TICK_SECONDS,
        secondsPassed: TICK_SECONDS,
        heroX: state.hero.x,
        traits: STANDARD_DEMON_TRAITS,
        random: state.bossRandom,
      },
    ]);
    expect(state.hero.x).toBeGreaterThan(0);
  });
});

describe('taking a hit', () => {
  it('leaves a demon unhurt, and the shot used up, if no damage gets through', () => {
    const asked: number[] = [];
    lend('grunt', {
      takeHit: (_demon, damage) => {
        asked.push(damage);
        return 0;
      },
    });
    const state = emptyRun();
    const demon = addDemon(state, 'grunt', 1);
    addShot(state);
    const events = step(state);

    expect(asked).toEqual([10]);
    expect(demon.health).toBe(12);
    expect(state.shots).toEqual([]);
    expect(events.map((event) => event.type)).toEqual(['demonHit']);
  });

  it('takes off only what gets through', () => {
    lend('grunt', { takeHit: (_demon, damage) => damage / 2 });
    const state = emptyRun();
    const demon = addDemon(state, 'grunt', 1);
    addShot(state);
    step(state);

    expect(demon.health).toBe(7);
  });
});

describe('every way of being hit', () => {
  it('asks the demon how much gets through', () => {
    lend('grunt', { takeHit: () => 0 });

    // Between them these strike, pierce, jump, burst and leave burning ground.
    for (const weapon of ['lance', 'chainBolt', 'fireFlask'] as const) {
      const state = createGame(1, weapon);
      state.nextWaveSeconds = state.nextGateSeconds = Infinity;
      state.weapon.hasSpecial = true;
      const demons = [6, 7, 8].map((distance) => addDemon(state, 'grunt', distance));
      const hitIds = new Set<number>();

      for (let steps = 0; steps < 50; steps += 1) {
        for (const event of step(state)) {
          if (event.type === 'demonHit') {
            hitIds.add(event.demonId);
          }
        }
      }

      expect(hitIds.size).toBe(3);
      expect(demons.map((demon) => demon.health)).toEqual([12, 12, 12]);
    }
  });
});

describe('resisting a knockback', () => {
  /** How far a brute is from the hero after one knocking shot from a scattergun. */
  function distanceAfterKnock(pushResistance?: number): number {
    lend('brute', pushResistance === undefined ? {} : { pushResistance });
    const state = emptyRun();
    const demon = addDemon(state, 'brute', 1);
    addShot(state, { weapon: 'scattergun', form: 'knocking', endDistance: 14 });
    step(state);
    return demon.distance;
  }

  it('ignores the given share of the push, and none by default', () => {
    const walked = 1 - DEMONS.brute.speed * TICK_SECONDS;
    const pushed = distanceAfterKnock() - walked;

    expect(pushed).toBeGreaterThan(0);
    expect(distanceAfterKnock(0.25) - walked).toBeCloseTo(pushed * 0.75, 10);
    expect(distanceAfterKnock(1)).toBeCloseTo(walked, 10);
  });
});

describe('acting', () => {
  it('adds demons with new ids that move and can be hit only from the next step', () => {
    lend('brute', {
      act: () => ({ demons: [{ kind: 'grunt', x: 0, distance: 1, health: 12, phase: 0 }] }),
    });
    const state = emptyRun();
    addDemon(state, 'brute', 30, 0.8);
    addShot(state);
    step(state);

    const born = state.demons[1]!;
    expect(born).toEqual({
      id: 2,
      kind: 'grunt',
      x: 0,
      laneX: 0,
      distance: 1,
      health: 12,
      fullHealth: 12,
      phase: 0,
    });
    expect(state.shots).toHaveLength(1);
    expect(state.nextDemonId).toBe(3);

    step(state);
    expect(born.distance).toBeLessThan(1);
    expect(born.health).toBe(2);
    expect(state.demons.map((demon) => demon.id)).toEqual([1, 2, 3]);
  });

  it('adds shots that are reported and move only from the next step', () => {
    const fired = { x: 0.6, distance: 20, speed: 6, hurt: 5, radius: 0.05 };
    lend('grunt', { act: () => ({ shots: [fired] }) });
    const state = emptyRun();
    addDemon(state, 'grunt', 30);
    const events = step(state);

    expect(events).toEqual([{ type: 'enemyShotFired', x: 0.6, distance: 20 }]);
    expect(state.enemyShots).toEqual([fired]);

    step(state);
    expect(state.enemyShots.map((shot) => shot.distance)).toEqual([20 - 6 * TICK_SECONDS, 20]);
    // The demon's own object is copied, not moved.
    expect(fired.distance).toBe(20);
  });

  it('comes after walking, and never at the hero’s line', () => {
    const seen: number[] = [];
    lend('grunt', {
      act: (demon) => {
        seen.push(demon.distance);
        return {};
      },
    });
    const state = emptyRun();
    addDemon(state, 'grunt', 10);
    addDemon(state, 'grunt', 0.01);
    step(state);

    expect(seen).toEqual([10 - DEMONS.grunt.speed * TICK_SECONDS]);
  });

  it('is not asked of a dead demon', () => {
    let asked = 0;
    lend('grunt', {
      act: () => {
        asked += 1;
        return {};
      },
    });
    const state = emptyRun();
    addDemon(state, 'grunt', 10).health = 0;
    step(state);

    expect(asked).toBe(0);
  });
});

describe('leaving demons behind', () => {
  it('puts them where the parent died, with new ids, and counts one kill', () => {
    lend('brute', { spawnsOnDeath: splitInTwo });
    const state = emptyRun();
    const parent = addDemon(state, 'brute', 1, 0.1);
    parent.health = 1;
    addShot(state, { x: 0.1, piercesLeft: 5 });
    const events = step(state);

    expect(events.map((event) => event.type)).toEqual(['demonKilled']);
    expect(state.kills).toBe(1);
    const left = state.demons.map(({ id, x, distance, health }) => ({ id, x, distance, health }));
    expect(left).toEqual([
      { id: 2, x: 0.1 - 0.2, distance: parent.distance, health: 3 },
      { id: 3, x: 0.1 + 0.2, distance: parent.distance, health: 3 },
    ]);

    // The piercing shot is still flying, and would hit them now.
    state.shots = [];
    step(state);
    expect(state.demons.every((demon) => demon.distance < parent.distance)).toBe(true);
    expect(state.demons).toHaveLength(2);
    expect(state.kills).toBe(1);
  });

  it('does not happen when the parent reaches the hero', () => {
    lend('brute', { spawnsOnDeath: splitInTwo });
    const state = emptyRun();
    addDemon(state, 'brute', 0.01, 0.5);
    const events = step(state);

    expect(events.map((event) => event.type)).toEqual(['demonReachedHero']);
    expect(state.demons).toEqual([]);
    expect(state.kills).toBe(0);
  });

  it('does not happen when the parent is killed just as it arrives', () => {
    lend('brute', { spawnsOnDeath: splitInTwo });
    const state = emptyRun();
    addDemon(state, 'brute', 0.01).health = 1;
    addShot(state, { distance: 0.1 });
    step(state);

    expect(state.kills).toBe(1);
    expect(state.demons).toEqual([]);
    expect(state.hero.health).toBe(100);
  });

  it('happens for every parent killed in a step, inside the walls', () => {
    lend('brute', { spawnsOnDeath: splitInTwo });
    const state = emptyRun();
    addDemon(state, 'brute', 1, 0.85).health = 1;
    addDemon(state, 'brute', 1, -0.85).health = 1;
    addShot(state, { x: 0.85 });
    addShot(state, { x: -0.85 });
    step(state);

    expect(state.kills).toBe(2);
    expect(state.demons.map((demon) => demon.id)).toEqual([3, 4, 5, 6]);
    expect(Math.max(...state.demons.map((demon) => Math.abs(demon.x)))).toBe(0.88);
  });
});
