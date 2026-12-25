/** Each weapon's special upgrade: when it is offered and what it changes. */
import { describe, expect, it } from 'vitest';
import { offerText } from '../../src/drawing/gateText';
import { type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import {
  createGatePair,
  FIRST_SPECIAL_PAIR,
  isGateFull,
  rememberOffers,
  takeArrivedGates,
  type GatePair,
} from '../../src/rules/gates';
import { createSeededRandom } from '../../src/rules/random';
import { swapWeapon } from '../../src/rules/upgrades';
import { WEAPONS, type WeaponKind } from '../../src/rules/weapons';
import { KNOCK_BACK } from '../../src/rules/weapons/scattergun';
import { FAR_DISTANCE, TICK_SECONDS } from '../../src/rules/world';

const KINDS = Object.keys(WEAPONS) as WeaponKind[];

/** A run with no waves or gates, whose weapon has its special. */
function upgradedRun(weapon: WeaponKind): GameState {
  const state = createGame(1, weapon);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.weapon.hasSpecial = true;
  return state;
}

/** Puts a demon down the corridor, tough enough to live unless told otherwise. */
function addDemon(
  state: GameState,
  distance: number,
  x = 0,
  health = 1000,
  kind: DemonKind = 'grunt',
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
  const gate = { kind: 'damage', level: 0, hits: 0, isCursed: false } as const;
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

/** Fires one volley and plays on until everything it made is gone. */
function fireOnce(state: GameState): GameEvent[] {
  const events = advanceGame(state, { targetX: state.hero.x }, TICK_SECONDS);
  state.fireCooldownSeconds = Infinity;

  for (let step = 0; step < 900 && state.shots.length > 0; step += 1) {
    events.push(...advanceGame(state, { targetX: state.hero.x }, TICK_SECONDS));
  }
  expect(state.shots).toEqual([]);
  return events;
}

/** Fires one flask and plays on until the ground is burning where it burst. */
function burnGround(state: GameState): void {
  advanceGame(state, { targetX: 0 }, TICK_SECONDS);
  state.fireCooldownSeconds = Infinity;
  while (!state.shots.some((shot) => shot.form === 'patch')) {
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
  }
}

/** The ids of the demons hit, in order. */
function hitIds(events: readonly GameEvent[]): number[] {
  return events.flatMap((event) =>
    event.type === 'demonHit' || event.type === 'demonKilled' ? [event.demonId] : [],
  );
}

describe('when a special is offered', () => {
  it('is from the fifth pair, at most once a run for each weapon, and never cursed', () => {
    let offered = 0;

    for (let seed = 0; seed < 100; seed += 1) {
      const run = createGame(seed);
      const random = createSeededRandom(seed);
      const offeredFor: WeaponKind[] = [];

      for (let number = 1; number <= 60; number += 1) {
        // Changes weapon now and then, to come back to ones offered before.
        if (number % 7 === 0) {
          swapWeapon(run, KINDS[(number / 7) % KINDS.length]!, 0);
        }
        const pair = createGatePair(number, run, random);
        rememberOffers(run, number, pair);

        for (const gate of [pair.left, pair.right]) {
          if (gate.kind === 'special') {
            expect(number).toBeGreaterThanOrEqual(FIRST_SPECIAL_PAIR);
            expect(gate.isCursed).toBe(false);
            // Nothing to strengthen, so shots go through.
            expect(isGateFull(gate, pair.weapon)).toBe(true);
            offeredFor.push(pair.weapon);
          }
        }
      }
      expect(new Set(offeredFor).size).toBe(offeredFor.length);
      offered += offeredFor.length;
    }
    expect(offered / 100).toBeGreaterThan(2);
  });

  it.each(KINDS)('is taken for the %s, and named on the note', (weapon) => {
    const run = createGame(1, weapon);
    const events: GameEvent[] = [];
    const special = { kind: 'special', level: 0, hits: 0, isCursed: false } as const;
    takeArrivedGates(
      [{ distance: 0, hitsPerLevel: 7, left: special, right: special, weapon }],
      run,
      0,
      events,
    );

    expect(run.weapon.hasSpecial).toBe(true);
    const taken = events[0] as Extract<GameEvent, { type: 'gateTaken' }>;
    expect(offerText(taken)).toBe(WEAPONS[weapon].special.name);
    expect(WEAPONS[weapon].special.name.length).toBeLessThanOrEqual(16);
  });

  it('is not offered again once the run has one, whatever the weapon', () => {
    const run = createGame(1);
    const random = createSeededRandom(1);
    run.weapon.hasSpecial = true;

    for (let number = 1; number <= 200; number += 1) {
      swapWeapon(run, KINDS[number % KINDS.length]!, 0);
      const pair = createGatePair(number, run, random);
      expect([pair.left.kind, pair.right.kind]).not.toContain('special');
    }
  });

  it('comes along through a swap, as the new weapon\'s own', () => {
    const run = upgradedRun('crossbow');
    swapWeapon(run, 'fireFlask', 0);
    advanceGame(run, { targetX: 0 }, TICK_SECONDS);
    expect(run.shots.map((shot) => shot.form)).toEqual(['kindling']);

    swapWeapon(run, 'crossbow', 0);
    run.fireCooldownSeconds = 0;
    advanceGame(run, { targetX: 0 }, TICK_SECONDS);
    expect(run.shots.at(-1)!.form).toBe('splitting');
  });
});

describe('split bolts', () => {
  it('breaks in two on the first demon, the halves hitting others for half', () => {
    const state = upgradedRun('crossbow');
    const first = addDemon(state, 4);
    const left = addDemon(state, 9, -0.35);
    const right = addDemon(state, 9, 0.35);
    const events = fireOnce(state);

    expect(hitIds(events).sort()).toEqual([first.id, left.id, right.id]);
    expect([first.health, left.health, right.health]).toEqual([990, 995, 995]);
  });

  it('splits only once, even when the bolt pierces', () => {
    const state = upgradedRun('crossbow');
    state.weapon.stats.pierce = 3;
    addDemon(state, 4);
    addDemon(state, 6);
    let most = 0;
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    state.fireCooldownSeconds = Infinity;

    while (state.shots.length > 0) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      most = Math.max(most, state.shots.length);
    }
    expect(most).toBe(3);
  });

  it('does not split on a gate', () => {
    const state = upgradedRun('crossbow');
    const pair = addGates(state, 5);
    fireOnce(state);

    expect(pair.right.hits).toBe(1);
  });
});

describe('knockback', () => {
  it('pushes a demon back for each pellet it survives', () => {
    const run = upgradedRun('scattergun');
    const plain = upgradedRun('scattergun');
    plain.weapon.hasSpecial = false;
    const pushed = addDemon(run, 2);
    const walked = addDemon(plain, 2);

    for (const state of [run, plain]) {
      for (let step = 0; step < 20; step += 1) {
        advanceGame(state, { targetX: 0 }, TICK_SECONDS);
        state.fireCooldownSeconds = Infinity;
      }
    }
    expect(pushed.distance - walked.distance).toBeCloseTo(6 * KNOCK_BACK, 8);
  });
});

describe('a pushed demon', () => {
  it('never goes past the far end of the corridor', () => {
    const state = upgradedRun('scattergun');
    const demon = addDemon(state, FAR_DISTANCE - 0.1);
    // Pellets do not fly this far by themselves, so one is put there.
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);
    state.fireCooldownSeconds = Infinity;
    const pellet = state.shots[0]!;
    state.shots = [{ ...pellet, x: 0, drift: 0, distance: FAR_DISTANCE - 1, endDistance: FAR_DISTANCE + 1 }];
    let farthest = 0;

    while (state.shots.length > 0) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      farthest = Math.max(farthest, demon.distance);
    }

    expect(demon.health).toBeLessThan(1000);
    expect(farthest).toBeLessThanOrEqual(FAR_DISTANCE);
  });
});

describe('echo lance', () => {
  it('follows with a slower, weaker lance that hits the column again', () => {
    const state = upgradedRun('lance');
    const column = [5, 10, 15].map((distance) => addDemon(state, distance));
    const events = fireOnce(state);

    expect(hitIds(events)).toHaveLength(6);
    expect(column.map((demon) => demon.health)).toEqual([940, 940, 940]);
  });

  it('counts half as much as a lance against a gate', () => {
    const state = upgradedRun('lance');
    const pair = addGates(state, 9);
    fireOnce(state);

    expect(pair.right.hits).toBe(4 + 2);
  });
});

describe('burning ground', () => {
  it('burns newcomers once, not those the burst already caught', () => {
    const state = upgradedRun('fireFlask');
    const caught = addDemon(state, 6);
    burnGround(state);
    const newcomer = addDemon(state, state.shots[0]!.distance + 2);
    const events: GameEvent[] = [];
    while (state.shots.length > 0) {
      events.push(...advanceGame(state, { targetX: 0 }, TICK_SECONDS));
    }

    expect(hitIds(events)).toEqual([newcomer.id]);
    expect([caught.health, newcomer.health]).toEqual([980, 980]);
  });

  it('spares demons behind an unfinished gate that has passed over it, and leaves the gate alone', () => {
    const state = upgradedRun('fireFlask');
    burnGround(state);
    const patch = state.shots[0]!;
    const pair = addGates(state, patch.distance - 0.2);
    const behind = addDemon(state, patch.distance + 1);
    const inFront = addDemon(state, pair.distance - 1);
    advanceGame(state, { targetX: 0 }, TICK_SECONDS);

    expect(pair.left.hits + pair.right.hits).toBe(0);
    expect(behind.health).toBe(1000);
    expect(inFront.health).toBe(980);
  });

  it('spares demons behind the unfinished gate that stopped the flask', () => {
    const state = upgradedRun('fireFlask');
    const pair = addGates(state, 9);
    burnGround(state);
    const behind = addDemon(state, pair.distance + 1.5);

    while (state.shots.length > 0) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      // Kept close behind the gate, over the fire, for as long as it burns.
      behind.distance = pair.distance + 1.5;
    }

    expect(behind.health).toBe(1000);
  });

  it('burns for one second', () => {
    const state = upgradedRun('fireFlask');
    burnGround(state);
    let steps = 0;

    while (state.shots.length > 0) {
      advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      steps += 1;
    }

    expect(steps * TICK_SECONDS).toBeCloseTo(1, 1);
  });
});

describe('chain burst', () => {
  it('bursts where the last jump ends, hitting each demon once', () => {
    const state = upgradedRun('chainBolt');
    const chain = [4, 7, 10].map((distance) => addDemon(state, distance));
    // Too far across to be jumped to before the others, but inside the burst.
    const beside = addDemon(state, 10.5, 0.5);
    const events = fireOnce(state);

    expect(events.filter((event) => event.type === 'shotBurst')).toEqual([
      expect.objectContaining({ distance: expect.closeTo(chain[2]!.distance, 0) }),
    ]);
    expect(hitIds(events)).toEqual([...chain.map((demon) => demon.id), beside.id]);
  });
});
