import { describe, expect, it } from 'vitest';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { WEAPONS } from '../../src/rules/weapons';
import { FAR_DISTANCE, SHOT_START_DISTANCE, TICK_SECONDS } from '../../src/rules/world';

/** A run with a fixed seed, so every test sees the same waves. */
function newGame(): GameState {
  return createGame(1);
}

/** Runs the game for a length of time in equal steps and collects the events. */
function run(
  state: GameState,
  targetX: number,
  seconds: number,
  stepSeconds = TICK_SECONDS,
): GameEvent[] {
  const events: GameEvent[] = [];
  const steps = Math.round(seconds / stepSeconds);

  for (let step = 0; step < steps; step += 1) {
    events.push(...advanceGame(state, { targetX }, stepSeconds));
  }
  return events;
}

describe('hero movement', () => {
  it('starts in the middle', () => {
    expect(newGame().hero.x).toBe(0);
  });

  it('moves no faster than 3.6 units a second, either way', () => {
    for (const side of [1, -1]) {
      const state = newGame();
      advanceGame(state, { targetX: side }, TICK_SECONDS);

      expect(state.hero.x).toBeCloseTo(side * 3.6 * TICK_SECONDS, 10);
    }
  });

  it('arrives at a near target without overshooting', () => {
    const state = newGame();
    run(state, 0.01, 1);

    expect(state.hero.x).toBeCloseTo(0.01, 10);
  });

  it('stops at 0.9 from the middle on both sides', () => {
    const state = newGame();

    run(state, 5, 2);
    expect(state.hero.x).toBeCloseTo(0.9, 10);
    expect(state.hero.targetX).toBe(0.9);

    run(state, -5, 2);
    expect(state.hero.x).toBeCloseTo(-0.9, 10);
  });
});

describe('automatic fire', () => {
  it('fires on the very first step, from the hero, and reports it', () => {
    const state = newGame();
    const events = advanceGame(state, { targetX: 0 }, TICK_SECONDS);

    expect(events).toEqual([{ type: 'shotFired', x: 0 }]);
    expect(state.shots).toEqual([
      { x: 0, distance: SHOT_START_DISTANCE, speed: 42, damage: 10, piercesLeft: 0, hitDemonIds: [], weapon: 'crossbow' },
    ]);
  });

  // The same rate whatever the step length, so it cannot depend on frame rate.
  it.each([1 / 30, 1 / 60, 1 / 144])('fires 45 shots in 10 s with steps of %f s', (step) => {
    const events = run(newGame(), 0, 10, step).filter((event) => event.type === 'shotFired');

    expect(events.length).toBeGreaterThanOrEqual(44);
    expect(events.length).toBeLessThanOrEqual(46);
  });

  it('does not drift over ten minutes', () => {
    const state = newGame();
    state.nextGateSeconds = Infinity; // gates would change the rate
    state.nextWaveSeconds = Infinity; // demons would end the run
    state.dueBosses = []; // and so would a boss
    const events = run(state, 0, 600).filter((event) => event.type === 'shotFired');

    expect(Math.abs(events.length - 600 * 4.5)).toBeLessThanOrEqual(1);
  });

  it('places the shots of a volley 0.085 apart, centred on the hero', () => {
    const state = newGame();
    state.weapon.stats.shotsPerVolley = 3;
    state.hero.x = 0.5;
    advanceGame(state, { targetX: 0.5 }, TICK_SECONDS);

    const positions = state.shots.map((shot) => shot.x);
    expect(positions).toHaveLength(3);
    expect(positions[0]).toBeCloseTo(0.415, 10);
    expect(positions[1]).toBeCloseTo(0.5, 10);
    expect(positions[2]).toBeCloseTo(0.585, 10);
  });

  it('gives each run its own copy of the weapon stats', () => {
    newGame().weapon.stats.damage = 99;

    expect(WEAPONS.crossbow.baseStats.damage).toBe(10);
    expect(newGame().weapon.stats.damage).toBe(10);
  });
});

describe('shots in flight', () => {
  it('move ahead at the shot speed without following the hero', () => {
    const state = newGame();
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    advanceGame(state, { targetX: 0.9 }, TICK_SECONDS);

    expect(state.shots[0]?.distance).toBeCloseTo(SHOT_START_DISTANCE + 42 * TICK_SECONDS, 10);
    expect(state.shots[0]?.x).toBe(0);
  });

  it('are removed at the far end', () => {
    const state = newGame();
    state.weapon.stats.shotsPerSecond = 0.001; // one shot only
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);

    const flightSeconds = (FAR_DISTANCE - SHOT_START_DISTANCE) / 42;
    run(state, 0, flightSeconds - 2 * TICK_SECONDS);
    expect(state.shots).toHaveLength(1);

    run(state, 0, 4 * TICK_SECONDS);
    expect(state.shots).toHaveLength(0);
  });
});
