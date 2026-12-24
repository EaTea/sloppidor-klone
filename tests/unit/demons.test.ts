import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import type { Shot } from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves and no new shots, so a test controls everything in it. */
function emptyRun(): GameState {
  const state = createGame(createSeededRandom(1));
  state.nextWaveSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  return state;
}

/** Puts a demon of a kind straight into the corridor. */
function addDemon(
  state: GameState,
  kind: DemonKind,
  distance: number,
  changes: Partial<Demon> = {},
): Demon {
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x: 0,
    laneX: 0,
    distance,
    health: DEMONS[kind].health,
    fullHealth: DEMONS[kind].health,
    phase: 0,
    ...changes,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** Puts a shot straight into the corridor. */
function addShot(state: GameState, changes: Partial<Shot> = {}): Shot {
  const shot: Shot = {
    x: 0,
    distance: 0.5,
    speed: 42,
    damage: 10,
    piercesLeft: 0,
    hitDemonIds: [],
    ...changes,
  };
  state.shots.push(shot);
  return shot;
}

/** Runs a number of steps and collects the events. */
function steps(state: GameState, count: number, stepSeconds = TICK_SECONDS): GameEvent[] {
  return Array.from({ length: count }, () =>
    advanceGame(state, { targetX: 0 }, stepSeconds),
  ).flat();
}

describe('demon movement', () => {
  it.each(['grunt', 'runner', 'brute'] as const)('walks a %s towards the hero', (kind) => {
    const state = emptyRun();
    const demon = addDemon(state, kind, 20);
    steps(state, 60);

    expect(demon.distance).toBeCloseTo(20 - DEMONS[kind].speed, 8);
  });

  it('keeps a grunt in its lane but weaves a runner around it', () => {
    const state = emptyRun();
    const grunt = addDemon(state, 'grunt', 30, { x: 0.3, laneX: 0.3 });
    const runner = addDemon(state, 'runner', 30, { x: 0.3, laneX: 0.3 });
    const runnerXs: number[] = [];

    for (let count = 0; count < 180; count += 1) {
      steps(state, 1);
      runnerXs.push(runner.x);
    }

    expect(grunt.x).toBe(0.3);
    expect(Math.min(...runnerXs)).toBeCloseTo(0.3 - 0.22, 2);
    expect(Math.max(...runnerXs)).toBeCloseTo(0.3 + 0.22, 2);
  });

  it.each([0.88, -0.88])('never weaves into a wall from lane %f', (laneX) => {
    const state = emptyRun();
    const runner = addDemon(state, 'runner', 30, { x: laneX, laneX });

    for (let count = 0; count < 180; count += 1) {
      steps(state, 1);
      expect(Math.abs(runner.x)).toBeLessThanOrEqual(0.9);
    }
  });
});

describe('shots hitting demons', () => {
  it('damages a demon, uses the shot up and reports the hit', () => {
    const state = emptyRun();
    const demon = addDemon(state, 'brute', 1);
    addShot(state);
    const events = steps(state, 1);

    expect(demon.health).toBe(80);
    expect(state.shots).toEqual([]);
    expect(events).toEqual([
      { type: 'demonHit', demonId: demon.id, kind: 'brute', x: 0, distance: demon.distance },
    ]);
  });

  it('kills, counts the kill and removes the demon', () => {
    const state = emptyRun();
    addDemon(state, 'runner', 1);
    addShot(state);
    const events = steps(state, 1);

    expect(events.map((event) => event.type)).toEqual(['demonKilled']);
    expect(state.kills).toBe(1);
    expect(state.demons).toEqual([]);
  });

  it('misses a demon beyond its radius plus the shot width', () => {
    const state = emptyRun();
    addDemon(state, 'grunt', 1, { x: 0.17, laneX: 0.17 });
    addShot(state);

    expect(steps(state, 1)).toEqual([]);
    expect(state.shots).toHaveLength(1);
  });

  it('hits the nearest demon first, whatever order they are listed in', () => {
    const state = emptyRun();
    const far = addDemon(state, 'brute', 1.1);
    const near = addDemon(state, 'brute', 0.8);
    addShot(state);
    steps(state, 1);

    expect(near.health).toBe(80);
    expect(far.health).toBe(90);
  });

  it('pierces through piercesLeft further demons, nearest first', () => {
    const state = emptyRun();
    const third = addDemon(state, 'brute', 1.1);
    const first = addDemon(state, 'brute', 0.7);
    const second = addDemon(state, 'brute', 0.9);
    addShot(state, { piercesLeft: 1 });
    steps(state, 3);

    expect([first.health, second.health, third.health]).toEqual([80, 80, 90]);
    expect(state.shots).toEqual([]);
  });

  it('hits each demon only once while piercing', () => {
    const state = emptyRun();
    const brute = addDemon(state, 'brute', 3);
    // Slow enough to overlap the demon for many steps.
    addShot(state, { speed: 3, piercesLeft: 5 });
    const events = steps(state, 90);

    expect(events.filter((event) => event.type === 'demonHit')).toHaveLength(1);
    expect(brute.health).toBe(80);
  });

  it('flies past a dead demon to the one behind', () => {
    const state = emptyRun();
    addDemon(state, 'runner', 0.8);
    const behind = addDemon(state, 'brute', 1);
    addShot(state);
    addShot(state);
    steps(state, 1);

    expect(state.kills).toBe(1);
    expect(behind.health).toBe(80);
  });

  it.each([1 / 30, 1 / 60, 1 / 144])('cannot skip a demon with steps of %f s', (step) => {
    // Demons at many places along the corridor, each in front of one shot.
    for (let distance = 2; distance < 38; distance += 0.37) {
      const state = emptyRun();
      const demon = addDemon(state, 'runner', distance, { health: 100 });
      demon.kind = 'grunt'; // no weaving out of the way
      addShot(state);
      const events = steps(state, Math.ceil(1 / step), step);

      expect(events.filter((event) => event.type === 'demonHit')).toHaveLength(1);
    }
  });

  it('can hit a demon at the far end before the shot is dropped', () => {
    const state = emptyRun();
    const brute = addDemon(state, 'brute', 39.9);
    addShot(state, { distance: 39.5 });
    steps(state, 1);

    expect(brute.health).toBe(80);
  });
});

describe('a demon reaching the hero', () => {
  it.each([
    ['grunt', 8],
    ['runner', 8],
    ['brute', 25],
  ] as const)('removes the %s and reports %i hurt', (kind, hurt) => {
    const state = emptyRun();
    addDemon(state, kind, 0.01);
    const events = steps(state, 1);

    expect(events).toEqual([expect.objectContaining({ type: 'demonReachedHero', kind, hurt })]);
    expect(state.demons).toEqual([]);
    expect(state.kills).toBe(0);
  });
});
