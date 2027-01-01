/**
 * The relics: what each changes about a run's setup, and what the rules then do
 * with it (the Thin veil's part is in thinVeil.test.ts). Runs are set up by hand,
 * with no waves or gates of their own.
 */
import { describe, expect, it } from 'vitest';
import { drawBlasts } from '../../src/drawing/blasts';
import { BONE } from '../../src/drawing/colours';
import { updateEffects, createEffects } from '../../src/drawing/effects';
import { computeView } from '../../src/drawing/projection';
import { DEMONS, type Demon, type DemonKind } from '../../src/rules/demons';
import { SHIELD_SHARE } from '../../src/rules/demons/shieldBearer';
import { advanceGame, createGame, type GameEvent, type GameState } from '../../src/rules/game';
import {
  createGatePair,
  gateAmount,
  maxLevelOf,
  type Gate,
  type GatePair,
} from '../../src/rules/gates';
import { createSeededRandom } from '../../src/rules/random';
import { RELICS, setupWithRelics, type RelicKind } from '../../src/rules/relics';
import { STANDARD_RUN_SETUP } from '../../src/rules/runSetup';
import type { Shot } from '../../src/rules/weapons';
import { TICK_SECONDS } from '../../src/rules/world';
import { recordCalls } from './recordingCanvas';

const ALL_RELICS = Object.keys(RELICS) as RelicKind[];

/** A run carrying some relics, in which nothing happens that a test did not put there. */
function emptyRun(...relics: RelicKind[]): GameState {
  const state = createGame(1, 'crossbow', undefined, setupWithRelics(relics));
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

/** A shield bearer whose shield the next hit breaks. */
function addCrackedBearer(state: GameState, distance: number, x = 0): Demon {
  return addDemon(state, 'shieldBearer', distance, { x, shieldHealth: 1 });
}

/** A shot that reaches anything up to 1.2 away in its first step. */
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

/** One step with the hero standing still in the middle. */
function step(state: GameState): GameEvent[] {
  return advanceGame(state, { targetX: 0 }, TICK_SECONDS);
}

/** The ids of the demons reported killed. */
function killedIds(events: readonly GameEvent[]): number[] {
  return events.flatMap((event) => (event.type === 'demonKilled' ? [event.demonId] : []));
}

describe('setting up a run with relics', () => {
  it('is exactly the standard setup with none', () => {
    expect(setupWithRelics([])).toBe(STANDARD_RUN_SETUP);
  });

  it('does not change the standard setup', () => {
    const before = structuredClone(STANDARD_RUN_SETUP);
    setupWithRelics(ALL_RELICS);

    expect(STANDARD_RUN_SETUP).toEqual(before);
  });

  it('comes to the same whatever the order', () => {
    expect(setupWithRelics([...ALL_RELICS].reverse())).toEqual(setupWithRelics(ALL_RELICS));
  });

  // As the README tells players; the tests below only see which way each goes.
  it('gives each relic the numbers it promises', () => {
    const traitsOf = (relic: RelicKind) => setupWithRelics([relic]).demonTraits;

    expect(traitsOf('crackedShields')).toMatchObject({ shardShare: 3, shardRadius: 1.5 });
    expect(traitsOf('hollowBones')).toMatchObject({ splitlingCount: 1, splitterHealthFactor: 0.3 });
    expect(traitsOf('faintCall')).toMatchObject({ gruntsPerCall: 1, summonerHealthFactor: 0.3 });
    expect(setupWithRelics(['firstRites']).gateStartLevels).toBe(1);
    expect(setupWithRelics(['secondBreath']).secondBreathHealth).toBe(25);
    expect(setupWithRelics(['thinVeil']).gatePassShare).toBe(0.5);
  });

  it('has a short line for every relic', () => {
    for (const relic of Object.values(RELICS)) {
      expect(relic.effect.length).toBeLessThanOrEqual(45);
    }
  });
});

describe('cracked shields', () => {
  it('hurts the demons around a shield that breaks, but not its bearer', () => {
    const state = emptyRun('crackedShields');
    const bearer = addCrackedBearer(state, 1);
    const near = addDemon(state, 'brute', 3, { x: 0.5, health: 1000 });
    const far = addDemon(state, 'brute', 20, { health: 1000 });
    addShot(state);

    const events = step(state);

    const { shardShare } = state.setup.demonTraits;
    expect(near.health).toBeCloseTo(1000 - shardShare * bearer.fullHealth * SHIELD_SHARE);
    expect(far.health).toBe(1000);
    expect(bearer.health).toBe(bearer.fullHealth);
    expect(events).toContainEqual(expect.objectContaining({ type: 'shieldShattered' }));
  });

  it('does nothing of the kind without the relic', () => {
    const state = emptyRun();
    addCrackedBearer(state, 1);
    const near = addDemon(state, 'brute', 3, { x: 0.5 });
    addShot(state);

    const events = step(state);

    expect(near.health).toBe(near.fullHealth);
    expect(events.map((event) => event.type)).not.toContain('shieldShattered');
  });

  it("does not shatter the Bulwark's shield", () => {
    const state = emptyRun('crackedShields');
    addDemon(state, 'bulwark', 1, { shieldHealth: 1 });
    addShot(state);

    expect(step(state).map((event) => event.type)).not.toContain('shieldShattered');
  });

  it('chains from shield to shield, counting each kill once', () => {
    const state = emptyRun('crackedShields');
    const first = addCrackedBearer(state, 1);
    const second = addCrackedBearer(state, 3, 0.4);
    // Both sets of shards reach it, and the first is enough to kill it.
    const grunt = addDemon(state, 'grunt', 2, { x: 0.6 });
    addShot(state);

    const events = step(state);

    expect(events.filter((event) => event.type === 'shieldShattered')).toHaveLength(2);
    // The second shield's shards came back and killed the first bearer, now bare.
    expect(killedIds(events).sort()).toEqual([first.id, grunt.id]);
    expect(state.kills).toBe(2);
    expect(second.health).toBe(second.fullHealth);
  });

  it('is stopped by an unfinished gate', () => {
    const state = emptyRun('crackedShields');
    addCrackedBearer(state, 1);
    const behind = addDemon(state, 'grunt', 4);
    const gate = { kind: 'damage', level: 0, hits: 0, isCursed: false } as const;
    state.gates = [
      { distance: 3, hitsPerLevel: 7, left: { ...gate }, right: { ...gate }, weapon: 'crossbow' },
    ];
    addShot(state);

    step(state);

    expect(behind.health).toBe(behind.fullHealth);
  });

  it('leaves no chain bolt jumping to a demon the shards killed', () => {
    const state = emptyRun('crackedShields');
    const struck = addDemon(state, 'brute', 1, { health: 1000 });
    const bearer = addCrackedBearer(state, 2);
    const grunt = addDemon(state, 'grunt', 3);
    addShot(state, { weapon: 'chainBolt', jumps: 2 });

    const events = step(state);

    const jumps = events.filter((event) => event.type === 'shotJumped');
    expect(jumps).toEqual([
      expect.objectContaining({ to: { x: bearer.x, distance: bearer.distance } }),
    ]);
    expect(killedIds(events)).toEqual([grunt.id]);
    expect(struck.health).toBeLessThan(1000);
  });

  it('kills a demon caught in a burst once only', () => {
    const state = emptyRun('crackedShields');
    addCrackedBearer(state, 1);
    const grunt = addDemon(state, 'grunt', 2, { x: 0.3 });
    addShot(state, { weapon: 'fireFlask', burstRadius: 0.5, damage: 20, endDistance: 30 });

    expect(killedIds(step(state))).toEqual([grunt.id]);
  });

  it('is seen as a blast', () => {
    const effects = createEffects(() => 0.5);
    updateEffects(effects, [{ type: 'shieldShattered', x: 0, distance: 5, radius: 1 }], 0);

    expect(effects.blasts).toHaveLength(1);

    // Its reach is most of the corridor wide, so it must not fill it with fire.
    const { calls, fills } = recordCalls((context) =>
      drawBlasts(context, computeView(390, 700), effects.blasts, true),
    );
    expect([...fills]).toEqual([BONE]);
    expect(calls.find((call) => call.name === 'fill')?.alpha).toBeLessThan(0.2);
  });
});

describe('hollow bones', () => {
  /** The splitlings left by killing one splitter that has just arrived. */
  function splitlingsOf(...relics: RelicKind[]): Demon[] {
    const state = emptyRun(...relics);
    state.pendingSpawns = [{ atSeconds: 0, kind: 'splitter', x: 0, health: 100, phase: 0 }];
    step(state);
    state.demons[0]!.distance = 1;
    addShot(state, { damage: 1000 });
    step(state);
    return state.demons;
  }

  it('leaves one frail splitling instead of three', () => {
    expect(splitlingsOf()).toHaveLength(3);
    expect(splitlingsOf('hollowBones')).toHaveLength(1);
    expect(splitlingsOf('hollowBones')[0]!.fullHealth).toBeCloseTo(
      splitlingsOf()[0]!.fullHealth * 0.3,
    );
  });
});

describe('faint call', () => {
  /** The demons after a summoner that has just arrived has made its first call. */
  function firstCall(...relics: RelicKind[]): Demon[] {
    const state = emptyRun(...relics);
    state.pendingSpawns = [{ atSeconds: 0, kind: 'summoner', x: 0, health: 55, phase: 0 }];
    step(state);
    const summoner = state.demons[0]!;
    summoner.distance = 17;
    summoner.secondsToNext = 0;
    step(state);
    return state.demons;
  }

  it('makes a frail summoner call a single frail grunt', () => {
    const [plain, ...plainGrunts] = firstCall();
    const [faint, ...faintGrunts] = firstCall('faintCall');

    expect(plainGrunts).toHaveLength(2);
    expect(faintGrunts).toHaveLength(1);
    expect(faint!.fullHealth).toBeCloseTo(plain!.fullHealth * 0.3);
    expect(faintGrunts[0]!.fullHealth).toBeCloseTo(plainGrunts[0]!.fullHealth * 0.3);
  });
});

describe('first rites', () => {
  /** The first two pairs of gates of a run. */
  function firstPairs(...relics: RelicKind[]): GatePair[] {
    const state = emptyRun(...relics);
    state.nextGateSeconds = 0;
    step(state);
    state.nextGateSeconds = 0;
    step(state);
    return state.gates;
  }

  it('brings every pair in strengthened once, or as far as a gate goes', () => {
    for (const { left, right } of firstPairs('firstRites')) {
      expect(left.level).toBe(Math.min(1, maxLevelOf(left, 'crossbow')));
      expect(right.level).toBe(Math.min(1, maxLevelOf(right, 'crossbow')));
    }
    expect(firstPairs().map((pair) => pair.left.level)).toEqual([0, 0]);
  });

  /** The penalty gates among many pairs, the same pairs whatever is carried. */
  function penaltyGates(...relics: RelicKind[]): Gate[] {
    const run = createGame(1, 'crossbow', undefined, setupWithRelics(relics));
    const random = createSeededRandom(1);
    const pairs = Array.from({ length: 60 }, (_, index) => createGatePair(index + 1, run, random));

    return pairs.flatMap((pair) => [pair.left, pair.right]).filter((gate) => gate.isCursed);
  }

  it('brings penalties in smaller, and one more level turns them good', () => {
    const plain = penaltyGates();
    const shrunk = penaltyGates('firstRites');

    expect(shrunk.length).toBeGreaterThan(0);
    expect(shrunk).toHaveLength(plain.length);
    shrunk.forEach((gate, index) => {
      const amount = gateAmount(gate, 'crossbow');

      expect(amount).toBeLessThan(0);
      expect(amount).toBeGreaterThan(gateAmount(plain[index]!, 'crossbow'));
      expect(gateAmount({ ...gate, level: gate.level + 1 }, 'crossbow')).toBeGreaterThan(0);
    });
  });

  it('offers the same gates, having drawn nothing extra', () => {
    const offers = (pairs: GatePair[]) => pairs.map((pair) => [pair.left.kind, pair.right.kind]);

    expect(offers(firstPairs('firstRites'))).toEqual(offers(firstPairs()));
  });
});

describe('second breath', () => {
  /** Puts an enemy shot about to hit the hero. */
  function addEnemyShot(state: GameState, hurt: number): void {
    state.enemyShots.push({ x: 0, distance: 0.01, speed: 10, hurt, radius: 0.1 });
  }

  it('leaves 25 health instead of a fatal shot, and says so, only once', () => {
    const state = emptyRun('secondBreath');
    addEnemyShot(state, 500);

    const events = step(state);

    expect(state.hero.health).toBe(25);
    expect(state.isOver).toBe(false);
    expect(state.secondBreathUsed).toBe(true);
    expect(events).toContainEqual({ type: 'secondBreath', x: 0 });

    addEnemyShot(state, 500);
    step(state);

    expect(state.outcome).toBe('fell');
  });

  it('saves from all the hurts of a step, demons getting through included', () => {
    const state = emptyRun('secondBreath');
    state.hero.health = 5;
    addEnemyShot(state, 50);
    addDemon(state, 'brute', 0.01);
    addDemon(state, 'brute', 0.01);

    step(state);

    expect(state.hero.health).toBe(25);
    expect(state.isOver).toBe(false);
  });

  it('does not save from the King reaching the hero', () => {
    const state = emptyRun('secondBreath');
    addDemon(state, 'ossuaryKing', 0);

    step(state);

    expect(state.outcome).toBe('fell');
    expect(state.secondBreathUsed).toBe(false);
  });

  it('is not there without the relic', () => {
    const state = emptyRun();
    addEnemyShot(state, 500);

    expect(step(state).map((event) => event.type)).not.toContain('secondBreath');
    expect(state.outcome).toBe('fell');
  });

  it('is shown as a note', () => {
    const effects = createEffects(() => 0.5);
    updateEffects(effects, [{ type: 'secondBreath', x: 0 }], 0);

    expect(effects.notes[0]!.text).toBe('Second breath');
  });
});
