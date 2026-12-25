/**
 * The bosses: when they come, how each fights, and how killing the last one, or
 * not, ends the run. Timed behaviour is checked at more than one step length.
 */
import { describe, expect, it } from 'vitest';
import { toHudText } from '../../src/hud';
import { parseBoss } from '../../src/bossChoice';
import { bossIn, createBossSchedule } from '../../src/rules/bosses';
import { DEMONS, type BossKind, type Demon, type DemonKind } from '../../src/rules/demons';
import { ROW_GAP_REACH, ROW_GAP_WIDTH, rowWithGap } from '../../src/rules/demons/bossShared';
import { STANDARD_DEMON_TRAITS, type DemonTraits } from '../../src/rules/demons/shared';
import { HERO_HALF_WIDTH } from '../../src/rules/enemyShots';
import {
  advanceGame,
  CELEBRATION_SECONDS,
  createGame,
  type GameEvent,
  type GameState,
} from '../../src/rules/game';
import { createGatePair } from '../../src/rules/gates';
import { LOADOUTS } from '../../src/rules/loadouts';
import { createSeededRandom } from '../../src/rules/random';
import { STANDARD_RUN_SETUP } from '../../src/rules/runSetup';
import { healthScaleOfWave } from '../../src/rules/waves';
import type { Shot } from '../../src/rules/weapons';
import { HERO_MAX_HEALTH, HERO_MAX_SPEED, HERO_MAX_X, TICK_SECONDS } from '../../src/rules/world';
import { botTarget } from './bot';

const BOSSES: readonly BossKind[] = ['bonecaller', 'bulwark', 'ossuaryKing'];
/** The step lengths that timings are checked at. */
const STEPS = [1 / 30, 1 / 144];

/**
 * A run with no waves, gates, new shots or bosses of its own. `traits` changes
 * some of its setup's numbers for what demons do.
 */
function emptyRun(traits: Partial<DemonTraits> = {}): GameState {
  const state = createGame(1, 'crossbow', undefined, {
    ...STANDARD_RUN_SETUP,
    demonTraits: { ...STANDARD_DEMON_TRAITS, ...traits },
  });
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  state.dueBosses = [];
  return state;
}

/** Puts a demon straight into the corridor. */
function addDemon(state: GameState, kind: DemonKind, distance: number, changes: Partial<Demon> = {}): Demon {
  const { health } = DEMONS[kind];
  const demon: Demon = {
    id: state.nextDemonId, kind, x: 0, laneX: 0, distance, health, fullHealth: health, phase: 0,
    ...changes,
  };
  state.nextDemonId += 1;
  state.demons.push(demon);
  return demon;
}

/** A boss already standing where it fights. */
function standingBoss(state: GameState, kind: BossKind, changes: Partial<Demon> = {}): Demon {
  return addDemon(state, kind, 15, { boss: { attacks: 0, stoodSeconds: 0 }, ...changes });
}

/** A shot about to hit whatever is at x 0 and distance 15, strong enough to kill. */
function killingShot(state: GameState, damage = 1e9): void {
  const shot: Shot = {
    x: 0, distance: 14.9, speed: 42, damage, piercesLeft: 0, hitDemonIds: [], weapon: 'crossbow',
  };
  state.shots.push(shot);
}

/** Runs for a time in steps of a length, collecting events; the hero stays at `targetX`. */
function runFor(state: GameState, seconds: number, step = TICK_SECONDS, targetX = 0): GameEvent[] {
  return Array.from({ length: Math.round(seconds / step) }, () =>
    advanceGame(state, { targetX }, step),
  ).flat();
}

/** The times at which events of a type happen over `seconds`. */
function timesOf(state: GameState, type: GameEvent['type'], seconds: number, step: number): number[] {
  const times: number[] = [];
  while (state.elapsedSeconds < seconds - 1e-9) {
    if (advanceGame(state, { targetX: 0.9 }, step).some((event) => event.type === type)) {
      times.push(state.elapsedSeconds);
    }
    state.hero.health = HERO_MAX_HEALTH;
  }
  return times;
}

/** That each time is the expected one, or at most a step later. */
function expectTimes(times: number[], expected: number[], step: number): void {
  expect(times).toHaveLength(expected.length);
  times.forEach((time, index) => {
    expect(time).toBeGreaterThan(expected[index]! - 1e-6);
    expect(time).toBeLessThan(expected[index]! + step + 1e-6);
  });
}

describe('the boss schedule', () => {
  it('has a mid boss at 150 s and the final one at 300 s', () => {
    const [mid, final] = createBossSchedule(createSeededRandom(1));

    expect(['bonecaller', 'bulwark']).toContain(mid!.kind);
    expect([mid!.atSeconds, final]).toEqual([150, { kind: 'ossuaryKing', atSeconds: 300 }]);
  });

  it('picks either mid boss by the seed, the same one each time', () => {
    const picks = Array.from({ length: 40 }, (_unused, seed) => createGame(seed).dueBosses[0]!.kind);

    expect(new Set(picks)).toEqual(new Set(['bonecaller', 'bulwark']));
    expect(createGame(7).dueBosses).toEqual(createGame(7).dueBosses);
  });

  it.each(['bonecaller', 'bulwark'] as const)('sends a %s tried by name at 3 s', (kind) => {
    expect(createGame(1, 'crossbow', kind).dueBosses).toEqual([
      { kind, atSeconds: 3 },
      { kind: 'ossuaryKing', atSeconds: 300 },
    ]);
  });

  it('sends only the final boss when that is the one tried', () => {
    expect(createGame(1, 'crossbow', 'ossuaryKing').dueBosses).toEqual([
      { kind: 'ossuaryKing', atSeconds: 3 },
    ]);
  });

  it.each(STEPS)('brings it on time and reports it, in steps of %f s', (step) => {
    const state = createGame(1, 'crossbow', 'bulwark');
    state.nextGateSeconds = Infinity;
    const times = timesOf(state, 'bossArrived', 4, step);

    expectTimes(times, [3], step);
    expect(bossIn(state.demons)?.kind).toBe('bulwark');
  });

  it('gives a boss the health of the wave reached', () => {
    const state = emptyRun();
    state.waveNumber = 12;
    state.dueBosses = [{ kind: 'bonecaller', atSeconds: 0 }];
    runFor(state, TICK_SECONDS);

    expect(state.demons[0]!.fullHealth).toBeCloseTo(DEMONS.bonecaller.health * healthScaleOfWave(12));
    expect(healthScaleOfWave(0)).toBe(1);
  });

  it('makes a boss that falls due wait until the one there is gone', () => {
    const state = emptyRun();
    standingBoss(state, 'bulwark');
    state.dueBosses = [{ kind: 'ossuaryKing', atSeconds: 0 }];
    runFor(state, 1);
    expect(state.demons.map((demon) => demon.kind)).toEqual(['bulwark']);

    state.demons = [];
    const events = runFor(state, TICK_SECONDS);
    expect(events.map((event) => event.type)).toContain('bossArrived');
  });
});

describe.each(STEPS)('waves while a boss lives, in steps of %f s', (step) => {
  it('wait, and resume a couple of seconds after it dies', () => {
    const state = emptyRun();
    state.nextWaveSeconds = 1;
    const boss = standingBoss(state, 'bulwark');
    runFor(state, 6, step);
    expect(state.waveNumber).toBe(0);

    boss.health = 0;
    const died = state.elapsedSeconds;
    while (state.waveNumber === 0) {
      runFor(state, step, step);
    }
    expect(state.elapsedSeconds - died).toBeGreaterThan(2 - step - 1e-6);
    expect(state.elapsedSeconds - died).toBeLessThan(2 + step + 1e-6);
  });

  it('leaves the demons already on their way to come, and gates to go on', () => {
    const state = emptyRun();
    standingBoss(state, 'bulwark');
    state.pendingSpawns = [{ atSeconds: 0.5, kind: 'grunt', x: 0, health: 12, phase: 0 }];
    state.nextGateSeconds = 1;
    runFor(state, 1.2, step);

    expect(state.demons.map((demon) => demon.kind)).toContain('grunt');
    expect(state.gates).toHaveLength(1);
  });
});

describe.each(STEPS)('a boss’s stand, in steps of %f s', (step) => {
  it.each(BOSSES)('%s walks in to 15, stands 45 s and walks on', (kind) => {
    const state = emptyRun();
    const boss = addDemon(state, kind, 15 + DEMONS[kind].speed);
    const stoodAt = (seconds: number): number => {
      while (state.elapsedSeconds < seconds - 1e-9) {
        runFor(state, step, step, 0.9);
        state.hero.health = HERO_MAX_HEALTH;
      }
      return boss.distance;
    };

    expect(stoodAt(2)).toBeCloseTo(15, 6);
    expect(stoodAt(45.5)).toBeCloseTo(15, 6);
    expect(stoodAt(47)).toBeLessThan(14);
    expect(boss.secondsToNext).toBeUndefined();
  });

  it.each(BOSSES)('%s gives up an attack it was winding up as it walks on', (kind) => {
    const state = emptyRun();
    const boss = standingBoss(state, kind, {
      secondsToNext: 0.5,
      boss: { attacks: 3, stoodSeconds: 44.8, markedLanes: [0] },
    });
    const events = runFor(state, 0.4, step, 0.9);

    // No warning is left on the floor for shots that will not come.
    expect(boss.boss!.markedLanes).toBeUndefined();
    expect(events.map((event) => event.type)).not.toContain('enemyShotFired');
  });
});

describe('a boss that reaches the hero', () => {
  it.each(['bonecaller', 'bulwark'] as const)('hurts 45 and is gone, the run going on (%s)', (kind) => {
    const state = emptyRun();
    addDemon(state, kind, 0.01, { boss: { attacks: 0, stoodSeconds: 45 } });
    runFor(state, TICK_SECONDS);

    expect(state.hero.health).toBe(HERO_MAX_HEALTH - 45);
    expect(state.demons).toEqual([]);
    expect(state.outcome).toBeNull();
  });

  it.each(Object.values(LOADOUTS))('is the end if it is the final one, for the $name', (loadout) => {
    const state = createGame(1, loadout);
    state.dueBosses = [];
    addDemon(state, 'ossuaryKing', 0.01, { boss: { attacks: 0, stoodSeconds: 45 } });
    const events = runFor(state, TICK_SECONDS);

    expect([state.hero.health, state.isOver, state.outcome]).toEqual([0, true, 'fell']);
    expect(events.filter((event) => event.type === 'runEnded')).toHaveLength(1);
  });
});

describe('knockback', () => {
  it.each(BOSSES)('does not move the %s', (kind) => {
    const state = emptyRun();
    const boss = standingBoss(state, kind);
    state.shots.push({
      x: 0, distance: 14.5, speed: 42, damage: 1, piercesLeft: 0, hitDemonIds: [],
      weapon: 'scattergun', form: 'knocking',
    });
    runFor(state, 0.1);

    expect(boss.distance).toBe(15);
    expect(DEMONS[kind].pushResistance).toBe(1);
  });
});

describe.each(STEPS)('the Bonecaller, in steps of %f s', (step) => {
  it('sways half a lane each way, every 7 s', () => {
    const state = emptyRun();
    const boss = standingBoss(state, 'bonecaller');
    const at = (seconds: number): number => {
      while (state.elapsedSeconds < seconds - 1e-9) {
        runFor(state, step, step);
        state.hero.health = HERO_MAX_HEALTH;
      }
      return boss.x;
    };

    expect(at(1.75)).toBeCloseTo(0.5, 2);
    expect(at(5.25)).toBeCloseTo(-0.5, 2);
    expect(at(7)).toBeCloseTo(0, 1);
  });

  it('calls three grunts every 5 s, each a grunt of its wave', () => {
    const state = emptyRun();
    const boss = standingBoss(state, 'bonecaller', { health: 3000, fullHealth: 3000 });
    const times: number[] = [];
    while (state.elapsedSeconds < 13) {
      const before = state.nextDemonId;
      runFor(state, step, step);
      state.hero.health = HERO_MAX_HEALTH;
      if (state.nextDemonId > before) {
        expect(state.nextDemonId - before).toBe(3);
        times.push(state.elapsedSeconds);
        expect(state.demons.at(-1)!.health).toBeCloseTo((3000 / DEMONS.bonecaller.health) * 12);
      }
    }
    expectTimes(times, [2, 7, 12], step);
    expect(boss.health).toBe(3000);
  });

  it('spits one shot down its own lane every 3.2 s', () => {
    const state = emptyRun();
    standingBoss(state, 'bonecaller');
    const times = timesOf(state, 'enemyShotFired', 8, step);

    expectTimes(times, [1.2, 4.4, 7.6], step);
  });

  it('marks the lane the spit will take, following it as it sways', () => {
    const state = emptyRun();
    const boss = standingBoss(state, 'bonecaller');
    runFor(state, 0.8, step);

    expect(boss.boss!.markedLanes).toEqual([boss.x]);
  });
});

describe('the Bulwark’s shield', () => {
  const shield = DEMONS.bulwark.health * 0.35;

  it('is worth 0.35 of its health, stops shots and takes all their damage', () => {
    const state = emptyRun();
    const boss = standingBoss(state, 'bulwark');
    const behind = addDemon(state, 'brute', 17);
    state.shots.push({
      x: 0, distance: 14.5, speed: 42, damage: 100, piercesLeft: Infinity, hitDemonIds: [],
      weapon: 'lance',
    });
    runFor(state, 0.3);

    expect(boss.health).toBe(DEMONS.bulwark.health);
    expect(boss.shieldHealth).toBeCloseTo(shield - 100);
    expect(behind.health).toBe(90);
  });

  it.each(STEPS)('grows back 8 s after it breaks, in steps of %f s', (step) => {
    const state = emptyRun();
    const boss = standingBoss(state, 'bulwark');
    killingShot(state, 10_000);
    runFor(state, step, step);
    expect(boss.shieldHealth).toBe(0);
    const broken = state.elapsedSeconds;

    while (boss.shieldHealth === 0) {
      runFor(state, step, step);
      state.hero.health = HERO_MAX_HEALTH;
    }
    expect(state.elapsedSeconds - broken).toBeGreaterThan(8 - 1e-6);
    expect(state.elapsedSeconds - broken).toBeLessThan(8 + step + 1e-6);
    expect(boss.shieldHealth).toBeUndefined();
    expect(boss.health).toBe(DEMONS.bulwark.health);
  });
});

describe.each(STEPS)('the Bulwark’s rows, in steps of %f s', (step) => {
  it('are marked a second ahead, then fired every 3.5 s', () => {
    const state = emptyRun();
    const boss = standingBoss(state, 'bulwark');
    runFor(state, 0.6, step);
    const marked = [...boss.boss!.markedLanes!];
    expect(marked.length).toBeGreaterThan(3);
    state.enemyShots = [];
    runFor(state, 1, step);
    expect(state.enemyShots.map((shot) => shot.x)).toEqual(marked);

    const next = emptyRun();
    standingBoss(next, 'bulwark');
    expectTimes(timesOf(next, 'enemyShotFired', 9, step), [1.5, 5, 8.5], step);
  });
});

describe('a row of shots', () => {
  /** The widest stretch of hero positions that no shot of the row would hit. */
  function gapsOf(lanes: readonly number[]): [number, number][] {
    const reach = 0.06 + HERO_HALF_WIDTH;
    const gaps: [number, number][] = [];
    let from = -HERO_MAX_X;
    for (const lane of lanes) {
      if (lane - reach > from + 0.002) {
        gaps.push([from, lane - reach]);
      }
      from = Math.max(from, lane + reach);
    }
    if (HERO_MAX_X > from + 0.002) {
      gaps.push([from, HERO_MAX_X]);
    }
    return gaps;
  }

  it('has one gap, at least 0.45 wide, within reach of the hero', () => {
    const random = createSeededRandom(5);
    for (let count = 0; count < 2000; count += 1) {
      const heroX = random() * 1.8 - 0.9;
      const gaps = gapsOf(rowWithGap(heroX, random));

      expect(gaps).toHaveLength(1);
      const [from, to] = gaps[0]!;
      // Measured between the shots' edges, with the hero's own width in it.
      expect(to - from + 2 * HERO_HALF_WIDTH).toBeGreaterThanOrEqual(0.45);
      expect(to - from + 2 * HERO_HALF_WIDTH).toBeCloseTo(ROW_GAP_WIDTH);
      expect(Math.abs((from + to) / 2 - heroX)).toBeLessThanOrEqual(ROW_GAP_REACH + 1e-9);
      // Never just where the hero stands already.
      expect(Math.abs((from + to) / 2 - heroX)).toBeGreaterThan(0.3);
    }
  });

  it('can be reached within the wind-up by the slowest loadout', () => {
    const slowest = Math.min(...Object.values(LOADOUTS).map((l) => l.modifiers.speedFactor));

    expect(ROW_GAP_REACH / (HERO_MAX_SPEED * slowest)).toBeLessThan(DEMONS.bulwark.windUpSeconds!);
  });
});

describe.each(STEPS)('every attack can be avoided, in steps of %f s', (step) => {
  // Health shares that show each way of fighting, and the slowest loadout.
  it.each([
    ['bonecaller', 1],
    ['bulwark', 1],
    ['ossuaryKing', 1],
    ['ossuaryKing', 0.5],
    ['ossuaryKing', 0.2],
  ] as const)('by a hero as slow as the Butcher, against the %s at %f health', (kind, share) => {
    for (const start of [-0.9, 0, 0.9]) {
      const state = createGame(3, LOADOUTS.butcher);
      state.nextWaveSeconds = Infinity;
      state.nextGateSeconds = Infinity;
      state.fireCooldownSeconds = Infinity;
      state.dueBosses = [];
      state.hero.x = start;
      const full = DEMONS[kind].health;
      standingBoss(state, kind, { health: full * share });
      let target = start;
      let decideAt = 0;
      let hits = 0;
      let fired = 0;

      while (state.elapsedSeconds < 30) {
        if (state.elapsedSeconds >= decideAt) {
          target = botTarget(state);
          decideAt += 0.15;
        }
        // The demons it calls are no attack of its own, and would end the test.
        state.demons = state.demons.filter((demon) => DEMONS[demon.kind].boss);
        const events = advanceGame(state, { targetX: target }, step);
        hits += events.filter((event) => event.type === 'enemyShotHitHero').length;
        fired += events.filter((event) => event.type === 'enemyShotFired').length;
      }
      expect(fired).toBeGreaterThan(5);
      expect(hits).toBe(0);
    }
  });
});

describe('the Ossuary King', () => {
  /** A King with a share of its health, and the lanes it marks first. */
  function marks(share: number, heroX = 0.2): { boss: Demon; lanes: number[]; state: GameState } {
    const state = emptyRun();
    state.hero.x = heroX;
    const boss = standingBoss(state, 'ossuaryKing', { health: DEMONS.ossuaryKing.health * share });
    runFor(state, 0.6, TICK_SECONDS, heroX);
    return { boss, lanes: boss.boss!.markedLanes!, state };
  }

  it('aims three shots around the hero above 60% of its health', () => {
    expect(marks(0.61).lanes.map((x) => Number(x.toFixed(2)))).toEqual([-0.15, 0.2, 0.55]);
  });

  it('leaves out a shot that would be beyond the wall', () => {
    expect(marks(1, 0.9).lanes).toHaveLength(2);
  });

  it('sends rows from 60% down', () => {
    expect(marks(0.6).lanes.length).toBeGreaterThan(3);
  });

  it('calls two splitters once, from 60% down', () => {
    const { state, boss } = marks(0.61);
    expect(state.demons).toHaveLength(1);
    boss.health = boss.fullHealth * 0.6;
    runFor(state, 0.1);

    const splitters = state.demons.filter((demon) => demon.kind === 'splitter');
    expect(splitters).toHaveLength(2);
    expect(splitters[0]!.fullHealth).toBeCloseTo(DEMONS.splitter.health);
  });

  it.each([
    [1, 2.8],
    [0.5, 2.8],
    [0.2, 2],
  ])('attacks at %f of its health every %f s', (share, between) => {
    const state = emptyRun();
    standingBoss(state, 'ossuaryKing', { health: DEMONS.ossuaryKing.health * share });
    const times = timesOf(state, 'enemyShotFired', 1.5 + between * 2 + 0.1, TICK_SECONDS);

    expectTimes(times, [1.5, 1.5 + between, 1.5 + between * 2], TICK_SECONDS);
  });

  it('takes rows and aimed shots in turn below 30%', () => {
    const state = emptyRun();
    const boss = standingBoss(state, 'ossuaryKing', { health: DEMONS.ossuaryKing.health * 0.2 });
    const sizes: number[] = [];
    for (let attacks = 0; attacks < 4; ) {
      const events = advanceGame(state, { targetX: 0 }, TICK_SECONDS);
      const fired = events.filter((event) => event.type === 'enemyShotFired').length;
      if (fired > 0) {
        attacks += 1;
        sizes.push(fired);
      }
      state.hero.health = HERO_MAX_HEALTH;
    }

    expect(boss.boss!.attacks).toBe(4);
    expect([sizes[1], sizes[3]]).toEqual([3, 3]);
    expect(Math.min(sizes[0]!, sizes[2]!)).toBeGreaterThan(3);
  });

  it.each(STEPS)('creeps forward below 30%% only, in steps of %f s', (step) => {
    for (const [share, distance] of [[0.3, 15], [0.29, 13]] as const) {
      const state = emptyRun();
      const boss = standingBoss(state, 'ossuaryKing', { health: DEMONS.ossuaryKing.health * share });
      for (let time = 0; time < 10 - 1e-9; time += step) {
        advanceGame(state, { targetX: 0 }, step);
        state.hero.health = HERO_MAX_HEALTH;
      }
      expect(boss.distance).toBeCloseTo(distance, 1);
    }
  });
});

describe.each(STEPS)('the King told to frenzy from 60%%, in steps of %f s', (step) => {
  /** A King at 59% of its health: in a frenzy only if the run says so. */
  function weakenedKing(traits: Partial<DemonTraits>): { state: GameState; boss: Demon } {
    const state = emptyRun(traits);
    const health = DEMONS.ossuaryKing.health * 0.59;
    const boss = standingBoss(state, 'ossuaryKing', { health });
    // Already called, so that its splitters do not join in.
    boss.boss!.hasCalled = true;
    return { state, boss };
  }

  it.each([
    ['as told', { kingFrenzyFromShare: 0.6 }, 2],
    ['as standard', {}, 2.8],
  ])('attacks %s', (_how, traits, between) => {
    const { state } = weakenedKing(traits);
    const times = timesOf(state, 'enemyShotFired', 1.5 + between * 2 + 0.1, step);

    expectTimes(times, [1.5, 1.5 + between, 1.5 + between * 2], step);
  });

  it.each([
    ['as told', { kingFrenzyFromShare: 0.6 }, 13],
    ['as standard', {}, 15],
  ])('creeps or stays %s', (_how, traits, distance) => {
    const { state, boss } = weakenedKing(traits);
    for (let time = 0; time < 10 - 1e-9; time += step) {
      advanceGame(state, { targetX: 0 }, step);
      state.hero.health = HERO_MAX_HEALTH;
    }

    expect(boss.distance).toBeCloseTo(distance, 1);
  });

  it('has the frenzy win over the rows, taking both in turn', () => {
    const { state } = weakenedKing({ kingFrenzyFromShare: 0.6 });
    const sizes: number[] = [];
    while (sizes.length < 2) {
      const events = advanceGame(state, { targetX: 0 }, step);
      const fired = events.filter((event) => event.type === 'enemyShotFired').length;
      if (fired > 0) {
        sizes.push(fired);
      }
      state.hero.health = HERO_MAX_HEALTH;
    }

    expect(sizes[0]).toBeGreaterThan(3);
    expect(sizes[1]).toBe(3);
  });
});

describe.each(STEPS)('winning, in steps of %f s', (step) => {
  /** A run in which the final boss has just been killed, with trouble about. */
  function killed(): { state: GameState; events: GameEvent[] } {
    const state = emptyRun();
    standingBoss(state, 'ossuaryKing');
    addDemon(state, 'brute', 0.5);
    state.enemyShots.push({ x: 0, distance: 0.6, speed: 11, hurt: 100, radius: 0.06 });
    state.pendingSpawns = [{ atSeconds: 9, kind: 'grunt', x: 0, health: 1, phase: 0 }];
    state.gates = [createGatePair(1, state, createSeededRandom(1))];
    killingShot(state);
    const events = runFor(state, step, step);
    return { state, events };
  }

  it('is watched for 1.5 s, in which nothing can hurt, and then is won', () => {
    const { state, events } = killed();
    expect(events.map((event) => event.type)).toContain('demonScattered');
    expect([state.isOver, state.kills, state.demons.length]).toEqual([false, 1, 0]);

    let time = 0;
    const later: GameEvent[] = [];
    while (!state.isOver) {
      later.push(...runFor(state, step, step));
      time += step;
    }
    expect(time).toBeGreaterThan(CELEBRATION_SECONDS - 1e-6);
    expect(time).toBeLessThan(CELEBRATION_SECONDS + step + 1e-6);
    expect([state.outcome, state.hero.health]).toEqual(['won', HERO_MAX_HEALTH]);
    expect(later.map((event) => event.type)).toEqual(['runEnded']);
    expect(runFor(state, 1, step)).toEqual([]);
  });

  it('clears the corridor at once, so that nothing hangs in the air', () => {
    const { state } = killed();

    expect([state.demons, state.enemyShots, state.gates, state.pendingSpawns]).toEqual([
      [], [], [], [],
    ]);
  });

  it('lets the hero move while it is watched', () => {
    const { state } = killed();
    runFor(state, 0.2, step, 0.5);

    expect(state.hero.x).toBeGreaterThan(0.3);
  });

  it('stands even if the hero would have fallen in the same step', () => {
    const state = emptyRun();
    state.hero.health = 1;
    standingBoss(state, 'ossuaryKing');
    addDemon(state, 'grunt', 0.001);
    killingShot(state);
    runFor(state, step, step);
    runFor(state, CELEBRATION_SECONDS + step, step);

    expect([state.outcome, state.hero.health]).toEqual(['won', 1]);
  });
});

describe('a mid boss’s death', () => {
  it('does not end the run', () => {
    const state = emptyRun();
    standingBoss(state, 'bulwark', { shieldHealth: 0 });
    killingShot(state);
    const events = runFor(state, TICK_SECONDS);

    expect(events.map((event) => event.type)).toEqual(['demonKilled']);
    expect([state.outcome, state.celebrationSecondsLeft]).toEqual([null, null]);
  });
});

describe('the boss bar’s words', () => {
  it('name the boss and say how much health is left, rounded up', () => {
    const state = emptyRun();
    expect([toHudText(state).bossName, toHudText(state).bossPercent]).toEqual(['', null]);

    standingBoss(state, 'ossuaryKing', { health: 1, fullHealth: 1000 });
    expect(toHudText(state).bossName).toBe('The Ossuary King');
    expect(toHudText(state).bossPercent).toBe(1);
  });
});

describe('the boss in the address', () => {
  it.each(BOSSES)('can be the %s', (kind) => {
    expect(parseBoss(`?seed=1&boss=${kind}`)).toBe(kind);
  });

  it.each(['', '?boss=', '?boss=grunt', '?boss=toString', '?boss=Bulwark'])(
    'is ignored in "%s"',
    (query) => {
      expect(parseBoss(query)).toBeNull();
    },
  );
});
