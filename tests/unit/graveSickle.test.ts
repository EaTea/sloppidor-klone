/** The grave sickle: how it flies out and back, what it cuts, and what ends it. */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import type { Gate, GatePair } from '../../src/rules/gates';
import { isUseful } from '../../src/rules/upgrades';
import { WEAPONS } from '../../src/rules/weapons';
import { HARVEST_SECONDS, SICKLE_RANGE } from '../../src/rules/weapons/graveSickle';
import { HERO_MAX_X, TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves or gates, holding one sickle that is ready to be thrown. */
function sickleRun(hasSpecial = false): GameState {
  const state = createGame(1, 'graveSickle');
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.weapon.stats.shotsPerVolley = 1;
  state.weapon.hasSpecial = hasSpecial;
  return state;
}

/** Puts a demon down the corridor, tough enough to live through many cuts. */
function addDemon(state: GameState, distance: number, x = 0, kind: DemonKind = 'brute'): Demon {
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x,
    laneX: x,
    distance,
    health: 1000,
    fullHealth: kind === 'shieldBearer' ? DEMONS[kind].health : 1000,
    phase: 0,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** Stops every demon where it is, so that distances in a test stay exact. */
function holdStill(state: GameState, places: readonly Readonly<Demon>[]): void {
  state.demons.forEach((demon, index) => {
    demon.distance = places[index]!.distance;
    demon.x = places[index]!.x;
  });
}

/** Throws one sickle and reports where it was after every step it lasted. */
function throwOnce(
  state: GameState,
  options: { heroTarget?: number; secondsPassed?: number; keepStill?: boolean } = {},
) {
  const { heroTarget = 0, secondsPassed = TICK_SECONDS, keepStill = true } = options;
  const places = state.demons.map((demon) => ({ ...demon }));
  const events: GameEvent[] = advanceGame(state, { targetX: 0 }, secondsPassed);
  state.fireCooldownSeconds = Infinity;
  const path: { x: number; distance: number; isReturning: boolean }[] = [];

  for (let step = 0; step < 900 && state.shots.length > 0; step += 1) {
    events.push(...advanceGame(state, { targetX: heroTarget }, secondsPassed));
    if (keepStill) {
      holdStill(state, places);
    }
    for (const shot of state.shots) {
      path.push({ x: shot.x, distance: shot.distance, isReturning: shot.isReturning === true });
    }
  }
  expect(state.shots).toEqual([]);
  return { events, path };
}

/** How often each demon was cut, by id. */
function cuts(events: readonly GameEvent[]): Record<number, number> {
  const counts: Record<number, number> = {};

  for (const event of events) {
    if (event.type === 'demonHit' || event.type === 'demonKilled') {
      counts[event.demonId] = (counts[event.demonId] ?? 0) + 1;
    }
  }
  return counts;
}

/** A pair of unshot damage gates. */
function addGates(state: GameState, distance: number): GatePair {
  const gate: Gate = { kind: 'damage', level: 0, hits: 0, isCursed: false };
  const pair: GatePair = {
    distance,
    hitsPerLevel: 100,
    left: { ...gate },
    right: { ...gate },
    weapon: 'graveSickle',
  };
  state.gates.push(pair);
  return pair;
}

describe('the flight of a grave sickle', () => {
  it('goes straight out, turns exactly at its range and comes back to the hero', () => {
    const { path } = throwOnce(sickleRun());
    const turn = path.findIndex((place) => place.isReturning);

    // It lay exactly at its range for the step before it started back.
    expect(path[turn - 1]).toEqual({ x: 0, distance: SICKLE_RANGE, isReturning: false });
    expect(path[turn]!.distance).toBeLessThan(SICKLE_RANGE);
    expect(Math.max(...path.map((place) => place.distance))).toBe(SICKLE_RANGE);
    expect(path.at(-1)!.distance).toBeLessThan(1);
  });

  it('reaches past where a boss stands', () => {
    expect(SICKLE_RANGE).toBeGreaterThan(15);
  });

  it('arrives where the hero stands now, moving across steadily', () => {
    const { path } = throwOnce(sickleRun(), { heroTarget: HERO_MAX_X });
    const back = path.filter((place) => place.isReturning);

    expect(path.filter((place) => !place.isReturning).every((place) => place.x === 0)).toBe(true);
    for (let index = 1; index < back.length; index += 1) {
      expect(back[index]!.x).toBeGreaterThan(back[index - 1]!.x);
    }
    // The last place seen is one step short of the hero.
    expect(back.at(-1)!.x).toBeGreaterThan(HERO_MAX_X * 0.9);
    expect(back.at(-1)!.x).toBeLessThanOrEqual(HERO_MAX_X);
  });

  it('stays inside the walls, however many are thrown from beside one', () => {
    for (const side of [-HERO_MAX_X, HERO_MAX_X]) {
      const state = sickleRun();
      state.weapon.stats.shotsPerVolley = 5;
      state.hero.x = side;
      advanceGame(state, { targetX: side }, TICK_SECONDS);
      state.fireCooldownSeconds = Infinity;

      while (state.shots.length > 0) {
        for (const shot of state.shots) {
          expect(Math.abs(shot.x)).toBeLessThanOrEqual(1);
        }
        advanceGame(state, { targetX: -side }, TICK_SECONDS);
      }
    }
  });

  it.each([1 / 30, 1 / 60, 1 / 144])('turns and homes the same with steps of %f s', (seconds) => {
    const state = sickleRun();
    const demon = addDemon(state, 10);
    state.hero.x = 0;
    const { events, path } = throwOnce(state, { secondsPassed: seconds });

    expect(Math.max(...path.map((place) => place.distance))).toBe(SICKLE_RANGE);
    expect(cuts(events)).toEqual({ [demon.id]: 2 });
  });
});

describe('what a grave sickle cuts', () => {
  it('cuts each demon once on the way out and once on the way back', () => {
    const state = sickleRun();
    const near = addDemon(state, 5);
    const atTheTurn = addDemon(state, SICKLE_RANGE);
    const beyond = addDemon(state, SICKLE_RANGE + 2);

    expect(cuts(throwOnce(state).events)).toEqual({ [near.id]: 2, [atTheTurn.id]: 2 });
    expect(beyond.health).toBe(1000);
  });

  it('has its whole pierce again after the turn', () => {
    const state = sickleRun();
    const column = [4, 6, 8].map((distance) => addDemon(state, distance));
    state.weapon.stats.pierce = column.length;

    expect(Object.values(cuts(throwOnce(state).events))).toEqual([2, 2, 2]);
  });

  it('does not come back once its pierce runs out on the way there', () => {
    const state = sickleRun();
    const column = [4, 6, 8, 10].map((distance) => addDemon(state, distance));
    state.weapon.stats.pierce = 2;
    const { events, path } = throwOnce(state);

    expect(cuts(events)).toEqual({ [column[0]!.id]: 1, [column[1]!.id]: 1, [column[2]!.id]: 1 });
    expect(path.some((place) => place.isReturning)).toBe(false);
  });

  it('sweeps a demon beside the hero’s first place when the hero moves over', () => {
    const state = sickleRun();
    const aside = addDemon(state, 6, 0.55);

    expect(cuts(throwOnce(state, { heroTarget: HERO_MAX_X }).events)).toEqual({ [aside.id]: 1 });
  });

  it.each([false, true])('is absorbed by an unfinished gate and does not come back', (special) => {
    const state = sickleRun(special);
    const pair = addGates(state, 12);
    const behind = addDemon(state, 14);
    const { path } = throwOnce(state);

    expect(path.some((place) => place.isReturning)).toBe(false);
    expect(behind.health).toBe(1000);
    expect(pair.right.hits).toBeGreaterThan(1);
  });

  it('is stopped by a shield', () => {
    const state = sickleRun();
    addDemon(state, 6, 0, 'shieldBearer');
    const behind = addDemon(state, 9);
    const { path } = throwOnce(state);

    expect(path.some((place) => place.isReturning)).toBe(false);
    expect(behind.health).toBe(1000);
  });
});

describe('Harvest moon', () => {
  it('has the sickle circle at its range for a moment before it comes back', () => {
    const { path } = throwOnce(sickleRun(true));
    const atRange = path.filter((place) => place.distance === SICKLE_RANGE);

    expect(atRange.length * TICK_SECONDS).toBeCloseTo(HARVEST_SECONDS, 1);
    expect(path.some((place) => place.isReturning)).toBe(true);
  });

  it('makes the sickle wider', () => {
    const cutsAt = (special: boolean): number => {
      const state = sickleRun(special);
      // Out of reach of a plain sickle, within that of a wider one.
      addDemon(state, 6, 0.38);
      return Object.keys(cuts(throwOnce(state).events)).length;
    };

    expect(cutsAt(false)).toBe(0);
    expect(cutsAt(true)).toBe(1);
  });

  it('cuts what comes to it while it circles once, and again on its way back', () => {
    const state = sickleRun(true);
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    state.fireCooldownSeconds = Infinity;
    while (state.shots[0]!.distance < SICKLE_RANGE) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    }
    // Walks into the sickle from beyond its range.
    const newcomer = addDemon(state, SICKLE_RANGE + 0.02);
    const events: GameEvent[] = [];
    while (!state.shots[0]!.isReturning) {
      events.push(...advanceGame(state, { targetX: 0 }, TICK_SECONDS));
    }
    // Circling through it for 0.6 s is still a single cut.
    expect(cuts(events)[newcomer.id]).toBe(1);

    // It flies far faster than a brute walks, and so catches it up going home.
    while (state.shots.length > 0) {
      events.push(...advanceGame(state, { targetX: 0 }, TICK_SECONDS));
    }
    expect(cuts(events)[newcomer.id]).toBe(2);
  });
});

describe('the upgrades of a grave sickle', () => {
  it.each(['damage', 'fireRate', 'shots', 'pierce'] as const)('include a use for %s', (kind) => {
    expect(isUseful(sickleRun(), kind)).toBe(true);
    expect(WEAPONS.graveSickle.upgrades[kind]).toBeDefined();
  });
});
