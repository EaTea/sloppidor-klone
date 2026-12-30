/** The funeral bell: how its waves roll, what they hit, and what ends them. */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import type { Gate, GatePair } from '../../src/rules/gates';
import { isUseful } from '../../src/rules/upgrades';
import { WEAPONS } from '../../src/rules/weapons';
import {
  BELL_PUSH,
  BELL_RANGE,
  BELL_REACH_PER_LEVEL,
  KNELL_SHARE,
  WAVE_EDGE_SHARE,
} from '../../src/rules/weapons/funeralBell';
import { TICK_SECONDS } from '../../src/rules/world';

/** A run with no waves or gates, holding a bell that is ready to toll. */
function bellRun(hasSpecial = false): GameState {
  const state = createGame(1, 'funeralBell');
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.weapon.hasSpecial = hasSpecial;
  return state;
}

/** Puts a demon down the corridor, with 1000 health unless told otherwise. */
function addDemon(
  state: GameState,
  distance: number,
  x = 0,
  kind: DemonKind = 'brute',
  health = 1000,
): Demon {
  const demon: Demon = {
    id: state.nextDemonId,
    kind,
    x,
    laneX: x,
    distance,
    health,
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
    weapon: 'funeralBell',
  };
  state.gates.push(pair);
  return pair;
}

/** Tolls once and plays on until every wave is gone. */
function tollOnce(state: GameState, secondsPassed = TICK_SECONDS) {
  const events: GameEvent[] = advanceGame(state, { targetX: state.hero.x }, secondsPassed);
  state.fireCooldownSeconds = Infinity;
  let farthest = 0;

  for (let step = 0; step < 900 && state.shots.length > 0; step += 1) {
    farthest = Math.max(farthest, ...state.shots.map((shot) => shot.distance));
    events.push(...advanceGame(state, { targetX: state.hero.x }, secondsPassed));
  }
  expect(state.shots).toEqual([]);
  return { events, farthest };
}

/** The hits and kills of each demon, by id, in order. */
function blows(events: readonly GameEvent[]): Record<number, string[]> {
  const found: Record<number, string[]> = {};

  for (const event of events) {
    if (event.type === 'demonHit' || event.type === 'demonKilled') {
      (found[event.demonId] ??= []).push(event.type);
    }
  }
  return found;
}

describe('the wave of a funeral bell', () => {
  it('hits every demon once, from wall to wall', () => {
    const state = bellRun();
    state.hero.x = -0.9;
    const demons = [-0.9, 0, 0.9].map((x) => addDemon(state, 8, x));

    const found = blows(tollOnce(state).events);

    expect(demons.map((demon) => found[demon.id])).toEqual(Array(3).fill(['demonHit']));
  });

  it('is strongest straight ahead, and faint but not gone at the far wall', () => {
    const state = bellRun();
    state.hero.x = -0.9;
    const [ahead, beside, far] = [-0.9, -0.65, 0.9].map((x) => addDemon(state, 8, x));

    tollOnce(state);

    const damage = state.weapon.stats.damage;
    expect(1000 - ahead!.health).toBeCloseTo(damage);
    expect(1000 - far!.health).toBeCloseTo(damage * WAVE_EDGE_SHARE);
    expect(beside!.health).toBeGreaterThan(ahead!.health);
    expect(beside!.health).toBeLessThan(far!.health);
    // Its push fades in the same way.
    expect(ahead!.distance).toBeGreaterThan(beside!.distance);
    expect(beside!.distance).toBeGreaterThan(far!.distance);
  });

  it.each([0, 2])('reaches its range and no farther, with %i levels of reach', (reach) => {
    const state = bellRun();
    state.weapon.stats.pierce = reach;
    const range = BELL_RANGE + reach * BELL_REACH_PER_LEVEL;
    const within = addDemon(state, range - 0.1);
    // Far enough that it cannot walk into the wave before it is gone.
    const beyond = addDemon(state, range + 4);

    const found = blows(tollOnce(state).events);

    expect(found[within.id]).toEqual(['demonHit']);
    expect(found[beyond.id]).toBeUndefined();
  });

  it('pushes back the living, but never a boss', () => {
    const push = (kind: DemonKind): number => {
      const state = bellRun();
      // Where bosses stand, so that the boss does not walk far in the meantime.
      const demon = addDemon(state, 15, 0, kind);
      const still = bellRun();
      still.fireCooldownSeconds = Infinity;
      const unhit = addDemon(still, 15, 0, kind);

      const { events } = tollOnce(state);
      for (let step = 0; step < 900 && still.elapsedSeconds < state.elapsedSeconds; step += 1) {
        advanceGame(still, { targetX: 0 }, TICK_SECONDS);
      }
      expect(events.some((event) => event.type === 'demonHit')).toBe(true);
      return demon.distance - unhit.distance;
    };

    expect(push('brute')).toBeCloseTo(BELL_PUSH);
    expect(push('ossuaryKing')).toBeCloseTo(0);
  });

  it('rolls on past demons and a raised shield, which takes the blow', () => {
    const state = bellRun();
    const bearer = addDemon(state, 5, 0, 'shieldBearer');
    const behind = [7, 9, 11].map((distance) => addDemon(state, distance));

    const found = blows(tollOnce(state).events);

    expect(bearer.health).toBe(1000);
    expect(bearer.shieldHealth).toBeLessThan(1200);
    expect(behind.map((demon) => found[demon.id])).toEqual(Array(3).fill(['demonHit']));
  });

  it.each([false, true])('is stopped by an unfinished gate (special: %s)', (special) => {
    const state = bellRun(special);
    const pair = addGates(state, 10);
    const behind = addDemon(state, 13);

    tollOnce(state);

    expect(behind.health).toBe(1000);
    expect(pair.right.hits).toBe(6);
    expect(pair.left.hits).toBe(0);
  });

  it('rolls through a full gate on the hero’s side, to both sides', () => {
    const state = bellRun();
    state.hero.x = 0.5;
    const pair = addGates(state, 10);
    pair.right.level = 99;
    const behind = [-0.6, 0.6].map((x) => addDemon(state, 13, x));

    tollOnce(state);

    expect(behind.map((demon) => demon.health < 1000)).toEqual([true, true]);
    expect(pair.left.hits).toBe(0);
  });

  it('sends later tolls out slower, and each hits', () => {
    const state = bellRun();
    state.weapon.stats.shotsPerVolley = 4;
    const demon = addDemon(state, 10);

    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    state.fireCooldownSeconds = Infinity;
    // Waves first move on the step after they are fired.
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    const distances = state.shots.map((shot) => shot.distance);
    expect([...distances].sort((first, second) => second - first)).toEqual(distances);
    expect(new Set(distances).size).toBe(4);
    // Each is slower than the first by one more share of its speed.
    const { shotSpeed } = state.weapon.stats;
    state.shots.forEach((shot, index) => {
      expect(shot.speed).toBeCloseTo(shotSpeed * (1 - 0.14 * index));
    });

    const events: GameEvent[] = [];
    for (let step = 0; step < 900 && state.shots.length > 0; step += 1) {
      events.push(...advanceGame(state, { targetX: 0 }, TICK_SECONDS));
    }
    expect(blows(events)[demon.id]).toHaveLength(4);
  });

  it.each([1 / 10, 1 / 30, 1 / 144])('hits the same with steps of %f s', (seconds) => {
    const state = bellRun();
    state.weapon.stats.shotsPerVolley = 2;
    const demons = [3, 3.5, 9, BELL_RANGE - 0.5].map((distance) => addDemon(state, distance));

    const found = blows(tollOnce(state, seconds).events);

    expect(demons.map((demon) => found[demon.id]?.length)).toEqual([2, 2, 2, 2]);
  });
});

describe('Death knell', () => {
  /** The health that a plain toll leaves at exactly the share that is finished. */
  const ON_THE_LINE = 1000 * KNELL_SHARE + WEAPONS.funeralBell.baseStats.damage;

  it('fells a demon left with no more than its share, in a single kill', () => {
    const state = bellRun(true);
    const weak = addDemon(state, 6, 0, 'brute', ON_THE_LINE);
    const sturdy = addDemon(state, 8, 0, 'brute', ON_THE_LINE + 1);

    const found = blows(tollOnce(state).events);

    expect(found[weak.id]).toEqual(['demonKilled']);
    expect(found[sturdy.id]).toEqual(['demonHit']);
    expect(state.demons).toEqual([sturdy]);
  });

  it('does nothing without the special', () => {
    const state = bellRun();
    const weak = addDemon(state, 6, 0, 'brute', 20);

    expect(blows(tollOnce(state).events)[weak.id]).toEqual(['demonHit']);
  });

  it.each(['bulwark', 'ossuaryKing'] as const)('never fells the %s', (kind) => {
    expect(DEMONS[kind].boss).toBeDefined();
    const state = bellRun(true);
    const boss = addDemon(state, 15, 0, kind, 100);

    tollOnce(state);

    expect(boss.health).toBeGreaterThan(0);
  });

  it('spares a shield bearer whose shield stands, but not one without', () => {
    const state = bellRun(true);
    const guarded = addDemon(state, 6, 0, 'shieldBearer', 100);
    const bare = addDemon(state, 8, 0, 'shieldBearer', 100);
    bare.shieldHealth = 0;

    const found = blows(tollOnce(state).events);

    expect(found[guarded.id]).toEqual(['demonHit']);
    expect(found[bare.id]).toEqual(['demonKilled']);
  });
});

describe('the upgrades of a funeral bell', () => {
  it.each(['damage', 'fireRate', 'shots', 'pierce'] as const)('include a use for %s', (kind) => {
    expect(isUseful(bellRun(), kind)).toBe(true);
  });
});
