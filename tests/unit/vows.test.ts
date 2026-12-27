/**
 * The two vows: what each changes about a run's setup, and what the rules then do
 * with it. Runs are set up by hand, with no waves or gates of their own.
 */
import { describe, expect, it } from 'vitest';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { advanceGame, createGame, type GameState } from '../../src/rules/game';
import { RELICS, setupWithRelics, type RelicKind } from '../../src/rules/relics';
import { STANDARD_RUN_SETUP, type RunSetup } from '../../src/rules/runSetup';
import { bonesWithVows, isVowKind, setupWithVows, VOWS, type VowKind } from '../../src/rules/vows';
import { HERO_MAX_X, TICK_SECONDS } from '../../src/rules/world';

const ALL_VOWS = Object.keys(VOWS) as VowKind[];
const ALL_RELICS = Object.keys(RELICS) as RelicKind[];

/** A run sworn to some vows, in which nothing happens that a test did not put there. */
function emptyRun(...vows: VowKind[]): GameState {
  const setup = setupWithVows(STANDARD_RUN_SETUP, vows);
  const state = createGame(1, 'crossbow', undefined, setup);
  state.nextWaveSeconds = Infinity;
  state.nextGateSeconds = Infinity;
  state.fireCooldownSeconds = Infinity;
  state.dueBosses = [];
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

/** One step with the hero standing still in the middle. */
function step(state: GameState): void {
  advanceGame(state, { targetX: 0 }, TICK_SECONDS);
}

/** A grunt sent in the way a wave sends one, after its first step. */
function arrivingGrunt(state: GameState, x = 0.2): Demon {
  state.pendingSpawns = [{ atSeconds: 0, kind: 'grunt', x, health: 100, phase: 1 }];
  step(state);
  return state.demons.at(-1)!;
}

/** The numbers of a setup that differ from the standard ones. */
function changedNumbers(setup: Readonly<RunSetup>): string[] {
  const { demonTraits, ...rest } = setup;
  const { demonTraits: standardTraits, ...standardRest } = STANDARD_RUN_SETUP;
  const differing = (own: object, standard: object): string[] =>
    Object.entries(own)
      .filter(([name, value]) => value !== standard[name as keyof typeof standard])
      .map(([name]) => name);

  return [...differing(rest, standardRest), ...differing(demonTraits, standardTraits)];
}

describe('setting up a run with vows', () => {
  it('gives each vow the numbers it promises', () => {
    const traitsOf = (vow: VowKind) => setupWithVows(STANDARD_RUN_SETUP, [vow]).demonTraits;

    expect(traitsOf('restlessDead')).toMatchObject({
      gruntWeaveWidth: 0.3,
      gruntSpeedFactor: 1.15,
      gruntHealthFactor: 1.35,
    });
    expect(traitsOf('crownedInRage')).toMatchObject({
      kingFrenzyFromShare: 1,
      kingCreepSpeed: 0.5,
    });
    expect(STANDARD_RUN_SETUP.demonTraits).toMatchObject({
      gruntWeaveWidth: 0,
      gruntSpeedFactor: 1,
      gruntHealthFactor: 1,
      kingCreepSpeed: 0.2,
    });
  });

  it('has a name and a short line for every vow', () => {
    expect(ALL_VOWS.map((kind) => VOWS[kind].name)).toEqual(['Restless dead', 'Crowned in rage']);
    for (const vow of Object.values(VOWS)) {
      expect(vow.effect.length).toBeLessThanOrEqual(45);
    }
  });

  it('knows its own names from others', () => {
    expect(ALL_VOWS.every(isVowKind)).toBe(true);
    for (const name of ['toString', 'secondBreath', '', 3, undefined]) {
      expect(isVowKind(name)).toBe(false);
    }
  });

  it('is the given setup itself with none', () => {
    const relics = setupWithRelics(['secondBreath']);

    expect(setupWithVows(relics, [])).toBe(relics);
  });

  it('does not change the setup it is given', () => {
    const before = structuredClone(STANDARD_RUN_SETUP);
    setupWithVows(STANDARD_RUN_SETUP, ALL_VOWS);

    expect(STANDARD_RUN_SETUP).toEqual(before);
  });

  it('changes no number that a relic or another vow changes', () => {
    const byRelics = ALL_RELICS.flatMap((relic) => changedNumbers(setupWithRelics([relic])));
    const byVows = ALL_VOWS.flatMap((vow) =>
      changedNumbers(setupWithVows(STANDARD_RUN_SETUP, [vow])),
    );

    expect(byVows.filter((name) => byRelics.includes(name))).toEqual([]);
    expect(new Set(byVows).size).toBe(byVows.length);
  });

  it('comes to the same on top of relics, whatever the order', () => {
    const sworn = setupWithVows(setupWithRelics(ALL_RELICS), ALL_VOWS);
    const relicsLast = ALL_RELICS.reduce<Readonly<RunSetup>>(
      (setup, relic) => RELICS[relic].apply(setup),
      setupWithVows(STANDARD_RUN_SETUP, [...ALL_VOWS].reverse()),
    );

    expect(sworn).toEqual(relicsLast);
  });
});

describe('restless dead', () => {
  it('leaves a grunt walking exactly straight without the vow', () => {
    const state = emptyRun();
    const grunt = arrivingGrunt(state);
    for (let count = 0; count < 60; count += 1) {
      step(state);
      expect(grunt.x).toBe(grunt.laneX);
    }
    expect(grunt.fullHealth).toBe(100);
  });

  it('makes a grunt swing round its lane', () => {
    const state = emptyRun('restlessDead');
    const grunt = arrivingGrunt(state);
    step(state);

    expect(grunt.laneX).toBe(0.2);
    expect(grunt.x).toBeCloseTo(0.2 + 0.3 * Math.sin(state.elapsedSeconds * 3 + grunt.phase), 8);
  });

  it('keeps a weaving grunt clear of the walls', () => {
    const state = emptyRun('restlessDead');
    const grunt = addDemon(state, 'grunt', 30, { x: 0.85 });
    let farthest = 0;
    for (let count = 0; count < 180; count += 1) {
      step(state);
      farthest = Math.max(farthest, grunt.x);
    }

    expect(farthest).toBe(HERO_MAX_X);
  });

  it('brings a grunt on faster and hardier', () => {
    const state = emptyRun('restlessDead');
    const grunt = arrivingGrunt(state);
    const before = grunt.distance;
    step(state);

    expect(before - grunt.distance).toBeCloseTo(DEMONS.grunt.speed * 1.15 * TICK_SECONDS, 8);
    expect(grunt.fullHealth).toBeCloseTo(135);
    expect(grunt.health).toBe(grunt.fullHealth);
  });

  it("makes a summoner's grunts hardier too", () => {
    /** The grunts a summoner has just called. */
    const calledGrunts = (...vows: VowKind[]): Demon[] => {
      const state = emptyRun(...vows);
      addDemon(state, 'summoner', 17, { secondsToNext: 0 });
      step(state);
      return state.demons.filter((demon) => demon.kind === 'grunt');
    };
    const [plain] = calledGrunts();
    const [restless] = calledGrunts('restlessDead');

    expect(restless!.fullHealth).toBeCloseTo(plain!.fullHealth * 1.35);
  });

  it.each([
    ['summoner', { secondsToNext: 0 }, 2],
    ['bonecaller', { boss: { attacks: 0, stoodSeconds: 0, secondsToCall: 0 } }, 3],
  ] as const)('has grunts called by a %s set off from their places', (caller, changes, count) => {
    const state = emptyRun('restlessDead');
    state.elapsedSeconds = 41.3;
    addDemon(state, caller, 15, changes);
    step(state);
    const grunts = state.demons.filter((demon) => demon.kind === 'grunt');
    step(state);

    expect(grunts).toHaveLength(count);
    for (const [index, grunt] of grunts.entries()) {
      const moved = grunt.x - grunt.laneX;
      expect(Math.abs(moved)).toBeLessThan(0.05);
      // Neighbours go opposite ways, so that they do not march in step.
      expect(Math.sign(moved)).toBe(index % 2 === 0 ? 1 : -1);
    }
  });

  it('leaves other demons as they were', () => {
    const state = emptyRun('restlessDead');
    state.pendingSpawns = [{ atSeconds: 0, kind: 'brute', x: 0.2, health: 100, phase: 1 }];
    step(state);
    const brute = state.demons[0]!;
    step(state);

    expect(brute.x).toBe(0.2);
    expect(brute.fullHealth).toBe(100);
  });
});

describe('crowned in rage', () => {
  /** The distance the King comes in a second of fighting with one health gone. */
  function crept(...vows: VowKind[]): number {
    const state = emptyRun(...vows);
    const health = DEMONS.ossuaryKing.health - 1;
    const king = addDemon(state, 'ossuaryKing', 15, {
      health,
      boss: { attacks: 0, stoodSeconds: 0, hasCalled: false },
    });
    for (let count = 0; count < 60; count += 1) {
      step(state);
    }
    return 15 - king.distance;
  }

  it('has the King creep forward, faster, from the first hit', () => {
    expect(crept()).toBe(0);
    expect(crept('crownedInRage')).toBeCloseTo(0.5, 8);
  });
});

describe('the bones a run is worth under vows', () => {
  it.each([
    [1000, 0, 1000],
    [1000, 1, 1250],
    [1000, 2, 1500],
    [3, 1, 3],
    [7, 1, 8],
    [7, 2, 10],
    [0, 2, 0],
  ])('makes %i bones under %i vows into %i', (bones, vowCount, worth) => {
    expect(bonesWithVows(bones, vowCount)).toBe(worth);
  });
});
