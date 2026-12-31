import { describe, expect, it } from 'vitest';
import { createEffects, updateEffects } from '../../src/drawing/effects';
import { stepEffects } from '../../src/drawing/effectsStep';
import {
  blendPicture,
  createMotionMemory,
  holdParticles,
  holdWorld,
  rememberParticles,
  rememberWorld,
} from '../../src/drawing/smoothMotion';
import { advanceGame, createGame } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import { TICK_SECONDS } from '../../src/rules/world';

/** A run with one of each moving thing, and effects with particles. */
function setUp() {
  const game = createGame(1);
  game.demons.push({
    id: 1,
    kind: 'grunt',
    x: 0.2,
    laneX: 0.2,
    distance: 20,
    health: 10,
    fullHealth: 10,
    phase: 0,
  });
  game.shots.push({
    x: 0,
    distance: 4,
    speed: 40,
    damage: 1,
    piercesLeft: 0,
    hitDemonIds: [],
    weapon: 'crossbow',
  });
  game.enemyShots.push({ x: 0.5, distance: 10, speed: 11, hurt: 10, radius: 0.06 });
  game.gates.push({
    distance: 30,
    hitsPerLevel: 5,
    weapon: 'crossbow',
    left: { kind: 'damage', level: 0, hits: 0, isCursed: false },
    right: { kind: 'shots', level: 0, hits: 0, isCursed: false },
  });

  const effects = createEffects(createSeededRandom(1));
  updateEffects(effects, [{ type: 'demonHit', demonId: 1, kind: 'grunt', x: 0, distance: 5 }], 0);

  return { game, effects, memory: createMotionMemory() };
}

/** Moves every moving thing on by a known amount, as a step would. */
function moveEverything({ game, effects }: ReturnType<typeof setUp>): void {
  game.elapsedSeconds += 1;
  game.hero.x += 0.4;
  game.demons[0]!.distance -= 2;
  game.demons[0]!.x += 0.2;
  game.shots[0]!.distance += 8;
  game.enemyShots[0]!.distance -= 4;
  game.gates[0]!.distance -= 6;
  for (const particle of effects.particles) {
    particle.x += 1;
    particle.up += 2;
  }
}

/** One step as main.ts takes it while playing. */
function step(run: ReturnType<typeof setUp>): void {
  rememberWorld(run.memory, run.game);
  rememberParticles(run.memory, run.effects);
  moveEverything(run);
}

describe('smooth motion', () => {
  it('draws moving things partway between the two steps', () => {
    const run = setUp();
    const particle = { ...run.effects.particles[0]! };
    step(run);

    const { game, effects } = blendPicture(run.memory, run.game, run.effects, 0.25);

    expect(game.elapsedSeconds).toBeCloseTo(0.25);
    expect(game.hero.x).toBeCloseTo(0.1);
    expect(game.demons[0]!.distance).toBeCloseTo(19.5);
    expect(game.demons[0]!.x).toBeCloseTo(0.25);
    expect(game.shots[0]!.distance).toBeCloseTo(6);
    expect(game.enemyShots[0]!.distance).toBeCloseTo(9);
    expect(game.gates[0]!.distance).toBeCloseTo(28.5);
    expect(effects.particles[0]!.x).toBeCloseTo(particle.x + 0.25);
    expect(effects.particles[0]!.up).toBeCloseTo(particle.up + 0.5);
  });

  it('draws new things where they are and leaves out those that are gone', () => {
    const run = setUp();
    step(run);
    run.game.demons = [{ ...run.game.demons[0]!, id: 2, distance: 40 }];
    run.game.shots = [];

    const { game } = blendPicture(run.memory, run.game, run.effects, 0.25);

    expect(game.demons).toEqual(run.game.demons);
    expect(game.shots).toEqual([]);
  });

  it('draws a new run as it is, not blended from the last one', () => {
    const run = setUp();
    step(run);
    const next = createGame(2);

    const { game } = blendPicture(run.memory, next, createEffects(Math.random), 0.5);

    expect(game.hero.x).toBe(0);
    expect(game.elapsedSeconds).toBe(0);
  });

  it('stands perfectly still while held, then carries on', () => {
    const run = setUp();
    step(run);
    const lastPlayed = blendPicture(run.memory, run.game, run.effects, 0.75);

    holdWorld(run.memory);
    holdParticles(run.memory);
    for (const fraction of [0, 0.3, 0.9]) {
      const held = blendPicture(run.memory, run.game, run.effects, fraction);
      expect(held.game.demons).toEqual(lastPlayed.game.demons);
      expect(held.game.hero).toEqual(lastPlayed.game.hero);
      expect(held.game.elapsedSeconds).toBe(lastPlayed.game.elapsedSeconds);
      expect(held.effects.particles).toEqual(lastPlayed.effects.particles);
    }

    const demonDistance = run.game.demons[0]!.distance;
    step(run);
    const resumed = blendPicture(run.memory, run.game, run.effects, 0.5);
    expect(resumed.game.demons[0]!.distance).toBeCloseTo(demonDistance - 1);
  });

  it('keeps particles moving while only the world is held, as after a game over', () => {
    const run = setUp();
    step(run);
    blendPicture(run.memory, run.game, run.effects, 0.5);
    holdWorld(run.memory);

    const early = blendPicture(run.memory, run.game, run.effects, 0.1);
    const late = blendPicture(run.memory, run.game, run.effects, 0.9);

    expect(late.game.demons).toEqual(early.game.demons);
    expect(late.effects.particles[0]!.x).toBeGreaterThan(early.effects.particles[0]!.x);
  });

  it('has particles remembered by each step of the effects', () => {
    const { game, effects, memory } = setUp();
    const particle = effects.particles[0]!;
    const before = particle.x;

    stepEffects(memory, effects, [], TICK_SECONDS);
    const drawn = blendPicture(memory, game, effects, 0.5).effects.particles[0]!;

    expect(particle.x).not.toBe(before);
    expect(drawn.x).toBeCloseTo((before + particle.x) / 2, 10);
  });

  it('never changes the game or the effects', () => {
    const run = setUp();
    step(run);
    /** Everything that can be copied: the random sources are functions. */
    const contents = () => ({
      game: { ...run.game, waveRandom: 0, gateRandom: 0, bossRandom: 0, volleyRandom: 0 },
      particles: run.effects.particles,
    });
    const before = structuredClone(contents());

    blendPicture(run.memory, run.game, run.effects, 0.5);

    expect(contents()).toEqual(before);
  });

  it('leaves a run playing exactly as it would without it', () => {
    const watched = createGame(3);
    const alone = createGame(3);
    const effects = createEffects(createSeededRandom(1));
    const memory = createMotionMemory();

    // Long enough for waves, shots, hits and a pair of gates.
    for (let count = 0; count < 900; count += 1) {
      rememberWorld(memory, watched);
      advanceGame(watched, { targetX: 0.5 }, TICK_SECONDS);
      blendPicture(memory, watched, effects, 0.5);
      advanceGame(alone, { targetX: 0.5 }, TICK_SECONDS);
    }

    expect(watched.demons).toEqual(alone.demons);
    expect(watched.shots).toEqual(alone.shots);
    expect(watched.kills).toBe(alone.kills);
  });
});
