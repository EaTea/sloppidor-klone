/**
 * The demons that ask something of the player: the shield bearer, the splitter
 * and its splitlings, the spitter and the summoner, each with its real numbers.
 * Timed behaviour is checked at more than one step length.
 */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import { STANDARD_DEMON_TRAITS, type DemonTraits } from '../../src/rules/demons/shared';
import { STANDARD_RUN_SETUP } from '../../src/rules/runSetup';
import { createVolley, WEAPONS, type Shot, type WeaponKind } from '../../src/rules/weapons';
import { DEMON_MAX_X, TICK_SECONDS } from '../../src/rules/world';

/**
 * A run with no waves, gates or new shots, so a test controls everything in it.
 * `traits` changes some of its setup's numbers for what demons do.
 */
function emptyRun(traits: Partial<DemonTraits> = {}): GameState {
  const state = createGame(1, 'crossbow', undefined, {
    ...STANDARD_RUN_SETUP,
    demonTraits: { ...STANDARD_DEMON_TRAITS, ...traits },
  });
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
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
  const { health } = DEMONS[kind];
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x: 0,
    laneX: 0,
    distance,
    health,
    fullHealth: health,
    phase: 0,
    ...changes,
  };
  demon.laneX = demon.x;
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
    weapon: 'crossbow',
    ...changes,
  };
  state.shots.push(shot);
  return shot;
}

/** Puts one volley of a weapon, with its special upgrade, into the corridor. */
function fire(state: GameState, weapon: WeaponKind): void {
  state.shots.push(...createVolley(weapon, true, WEAPONS[weapon].baseStats, 0, () => 0.5));
}

/** Runs for a time in steps of a length, collecting the events. */
function runFor(state: GameState, seconds: number, stepSeconds = TICK_SECONDS): GameEvent[] {
  return Array.from({ length: Math.round(seconds / stepSeconds) }, () =>
    advanceGame(state, { targetX: 0 }, stepSeconds),
  ).flat();
}

/** The step lengths that timings are checked at. */
const STEPS = [1 / 30, 1 / 144];

/** The times at which events of a type happen, running for `seconds`. */
function timesOf(
  state: GameState,
  type: GameEvent['type'],
  seconds: number,
  stepSeconds: number,
): number[] {
  const times: number[] = [];
  while (state.elapsedSeconds < seconds) {
    const events = advanceGame(state, { targetX: 0.9 }, stepSeconds);
    if (events.some((event) => event.type === type)) {
      times.push(state.elapsedSeconds);
    }
  }
  return times;
}

/** That each time is the expected one, or at most one step later. */
function expectTimes(times: number[], expected: number[], stepSeconds: number): void {
  expect(times).toHaveLength(expected.length);
  times.forEach((time, index) => {
    expect(time).toBeGreaterThan(expected[index]! - 1e-6);
    expect(time).toBeLessThan(expected[index]! + stepSeconds + 1e-6);
  });
}

describe('the numbers of the special demons', () => {
  it.each([
    ['shieldBearer', 0.17, 30, 3.8, 12],
    ['splitter', 0.2, 45, 3.6, 14],
    ['splitling', 0.09, 9, 6, 5],
    ['spitter', 0.15, 25, 4.2, 8],
    ['summoner', 0.18, 55, 4, 12],
  ] as const)('%s', (kind, radius, health, speed, hurt) => {
    expect(DEMONS[kind]).toMatchObject({ radius, health, speed, hurt });
  });
});

describe('the shield bearer', () => {
  it('takes hits on a shield of 1.2 times its health before being hurt', () => {
    const state = emptyRun();
    const bearer = addDemon(state, 'shieldBearer', 5);
    addShot(state, { damage: 20 });
    runFor(state, 0.2);

    expect([bearer.shieldHealth, bearer.health]).toEqual([16, 30]);
  });

  it('loses what is left of the hit that breaks the shield, then is hurt', () => {
    const state = emptyRun();
    const bearer = addDemon(state, 'shieldBearer', 5);
    addShot(state, { damage: 100 });
    runFor(state, 0.2);
    expect([bearer.shieldHealth, bearer.health]).toEqual([0, 30]);

    addShot(state);
    runFor(state, 0.2);
    expect(bearer.health).toBe(20);
  });

  it.each([30, 100])('stops a piercing shot of %i damage while the shield holds', (damage) => {
    const state = emptyRun();
    addDemon(state, 'shieldBearer', 5);
    const behind = addDemon(state, 'brute', 7);
    addShot(state, { damage, piercesLeft: Infinity });
    runFor(state, 0.5);

    expect(behind.health).toBe(90);
    expect(state.shots).toEqual([]);
  });

  it('lets shots through once the shield is gone', () => {
    const state = emptyRun();
    addDemon(state, 'shieldBearer', 5, { shieldHealth: 0 });
    const behind = addDemon(state, 'brute', 7);
    addShot(state, { piercesLeft: 1 });
    runFor(state, 0.5);

    expect(behind.health).toBe(80);
  });

  it.each(['lance', 'crossbow', 'chainBolt', 'scattergun'] as const)(
    'keeps those behind it safe from the %s, special upgrade and all',
    (weapon) => {
      const state = emptyRun();
      // A shield too strong to break, so that only what gets past it is seen.
      addDemon(state, 'shieldBearer', 5, { shieldHealth: 10_000 });
      const behind = addDemon(state, 'brute', 6);
      fire(state, weapon);
      // The pellets at the edge of the fan would pass beside it.
      state.shots = state.shots.filter((shot) => Math.abs(shot.x) < 0.04);
      const events = runFor(state, 2);

      expect(behind.health).toBe(90);
      expect(events.some((event) => event.type === 'shotJumped')).toBe(false);
      expect(state.shots).toEqual([]);
    },
  );

  it('is worn down by a jump from another demon', () => {
    const state = emptyRun();
    addDemon(state, 'brute', 5);
    const bearer = addDemon(state, 'shieldBearer', 7, { x: 0.4 });
    fire(state, 'chainBolt');
    runFor(state, 0.3);

    expect(bearer.shieldHealth).toBe(26);
  });

  it('is worn down by a burst, which also reaches round it', () => {
    const state = emptyRun();
    const bearer = addDemon(state, 'shieldBearer', 5);
    const beside = addDemon(state, 'brute', 5, { x: 0.25 });
    fire(state, 'fireFlask');
    runFor(state, 0.3);

    expect(bearer.shieldHealth).toBe(16);
    expect(beside.health).toBe(70);
  });
});

describe('the splitter', () => {
  /** The splitlings left after a splitter at a spot is killed. */
  function splitAt(x: number, distance: number, fullHealth = 45) {
    const state = emptyRun();
    addDemon(state, 'splitter', distance, { x, health: 1, fullHealth });
    addShot(state, { x, distance: distance - 0.5 });
    const events = runFor(state, TICK_SECONDS);
    // Seen before the shot flies on or they move.
    return { state, events, pieces: state.demons };
  }

  it('breaks into three splitlings side by side, each with a fifth of its health', () => {
    const { pieces, events, state } = splitAt(0.1, 1, 100);

    expect(events.map((event) => event.type)).toEqual(['demonKilled']);
    expect(state.kills).toBe(1);
    expect(pieces.map((piece) => piece.kind)).toEqual(['splitling', 'splitling', 'splitling']);
    expect(pieces.map((piece) => piece.health)).toEqual([20, 20, 20]);
    expect(pieces.map((piece) => piece.x)).toEqual([0.1 - 0.24, 0.1, 0.1 + 0.24]);
  });

  it.each([1, 20])('puts them where it died at %f, but no nearer than 5', (distance) => {
    const died = distance - DEMONS.splitter.speed * TICK_SECONDS;
    const { pieces } = splitAt(0, distance);

    expect(pieces).toHaveLength(3);
    for (const piece of pieces) {
      expect(piece.distance).toBeCloseTo(Math.max(5, died), 10);
    }
  });

  it.each([0.88, -0.88])('keeps them inside the walls and apart when it dies at %f', (x) => {
    const xs = splitAt(x, 10).pieces.map((piece) => piece.x);

    expect(Math.max(...xs.map(Math.abs))).toBeCloseTo(0.88, 10);
    expect(xs[1]! - xs[0]!).toBeCloseTo(0.24, 10);
    expect(xs[2]! - xs[1]!).toBeCloseTo(0.24, 10);
  });

  it('leaves nothing if it gets through', () => {
    const state = emptyRun();
    addDemon(state, 'splitter', 0.01);
    runFor(state, TICK_SECONDS);

    expect(state.demons).toEqual([]);
    expect(state.hero.health).toBe(100 - 14);
  });
});

// Starting 4.2 beyond where it stops, so that it arrives at exactly 1 s.
describe.each(STEPS)('the spitter, in steps of %f s', (step) => {
  const STOP = 16;
  const START = STOP + 4.2;
  const SHOTS = [1.7, 4.3, 6.9, 9.5, 12.1];

  it('stops at 16 and spits 0.7 s later, then every 2.6 s, five times', () => {
    const state = emptyRun();
    const spitter = addDemon(state, 'spitter', START);

    expectTimes(timesOf(state, 'enemyShotFired', 16, step), SHOTS, step);
    expect(spitter.timesActed).toBe(5);
  });

  it('stands until its last shot and then walks on', () => {
    const state = emptyRun();
    const spitter = addDemon(state, 'spitter', START);
    runFor(state, 12, step);
    expect(spitter.distance).toBe(STOP);
    expect(spitter.secondsToNext).toBeDefined();

    runFor(state, 2, step);
    expect(spitter.distance).toBeLessThan(STOP - 4.2);
    expect(spitter.secondsToNext).toBeUndefined();
  });

  it('spits straight down its own lane', () => {
    const state = emptyRun();
    addDemon(state, 'spitter', STOP, { x: 0.4 });
    const events = runFor(state, 0.8, step);

    expect(events).toEqual([{ type: 'enemyShotFired', x: 0.4, distance: STOP }]);
    expect(state.enemyShots[0]).toMatchObject({ x: 0.4, speed: 11, hurt: 8, radius: 0.06 });
  });
});

describe('a demon pushed back from where it stands', () => {
  it('walks up to it again with its clock still running', () => {
    const state = emptyRun();
    const spitter = addDemon(state, 'spitter', 16);
    runFor(state, 0.3);
    spitter.distance += 1;
    const events = runFor(state, 0.5);

    expect(spitter.distance).toBe(16);
    expect(events.map((event) => event.type)).toEqual(['enemyShotFired']);
  });
});

describe.each(STEPS)('the summoner, in steps of %f s', (step) => {
  const START = 17 + 4;
  const CALLS = [1.8, 5.8, 9.8, 13.8];

  it('stops at 17 and calls 0.8 s later, then every 4 s, four times', () => {
    const state = emptyRun();
    const summoner = addDemon(state, 'summoner', START);
    const times: number[] = [];

    while (state.elapsedSeconds < 17) {
      const before = state.nextDemonId;
      advanceGame(state, { targetX: 0 }, step);
      if (state.nextDemonId > before) {
        expect(state.nextDemonId - before).toBe(2);
        times.push(state.elapsedSeconds);
      }
    }
    expectTimes(times, CALLS, step);
    expect(summoner.distance).toBeLessThan(17 - 4 * 2);
  });
});

describe('a summoner’s grunts', () => {
  /** The demons a summoner has after its first call. */
  function called(x: number, fullHealth: number): Demon[] {
    const state = emptyRun();
    addDemon(state, 'summoner', 17, { x, health: fullHealth, fullHealth });
    runFor(state, 0.8);
    return state.demons.slice(1);
  }

  it('appear one to each side of it, with a grunt’s share of its health', () => {
    // A summoner of a later wave, with three times its first health.
    const grunts = called(0.1, 165);

    expect(grunts.map((grunt) => [grunt.kind, grunt.x, grunt.health])).toEqual([
      ['grunt', 0.1 - 0.3, 36],
      ['grunt', 0.1 + 0.3, 36],
    ]);
    expect(grunts.map((grunt) => grunt.distance)).toEqual([17, 17]);
  });

  it.each([0.8, -0.8])('stay inside the walls beside one at %f', (x) => {
    for (const grunt of called(x, 55)) {
      expect(Math.abs(grunt.x)).toBeLessThanOrEqual(0.88);
    }
  });
});

describe('a run with its own demon traits', () => {
  /** Kills a splitter at `x` and returns where its splitlings are, left to right. */
  function splitlingsOf(state: GameState, x: number): number[] {
    addDemon(state, 'splitter', 8, { x, health: 1 });
    addShot(state, { x, distance: 7.9 });
    runFor(state, TICK_SECONDS);

    expect(state.demons.every((demon) => demon.kind === 'splitling')).toBe(true);
    return state.demons.map((demon) => demon.x);
  }

  it.each([
    ['in the open', 0, [-0.12, 0.12]],
    ['beside the right wall', DEMON_MAX_X, [DEMON_MAX_X - 0.24, DEMON_MAX_X]],
    ['beside the left wall', -DEMON_MAX_X, [-DEMON_MAX_X, -DEMON_MAX_X + 0.24]],
  ])('can have a splitter leave two, %s', (_where, x, expected) => {
    const places = splitlingsOf(emptyRun({ splitlingCount: 2 }), x);

    expect(places).toHaveLength(2);
    places.forEach((place, index) => expect(place).toBeCloseTo(expected[index]!));
  });

  it('can have a summoner call one grunt, to its own lane', () => {
    const state = emptyRun({ gruntsPerCall: 1 });
    addDemon(state, 'summoner', 17, { x: 0.4 });
    runFor(state, 1);

    const grunts = state.demons.filter((demon) => demon.kind === 'grunt');
    expect(grunts.map((grunt) => grunt.laneX)).toEqual([0.4]);
  });

  it('does not share them with another run', () => {
    const fewer = emptyRun({ splitlingCount: 2 });
    const standard = emptyRun();

    expect(splitlingsOf(fewer, 0)).toHaveLength(2);
    expect(splitlingsOf(standard, 0)).toHaveLength(3);
    expect(STANDARD_RUN_SETUP.demonTraits).toEqual(STANDARD_DEMON_TRAITS);
  });
});
