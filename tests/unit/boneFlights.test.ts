/** The bones seen flying from a dead demon to the hero: decoration only. */
import { describe, expect, it } from 'vitest';
import { bonePoseOf, drawBoneFlights } from '../../src/drawing/boneFlights';
import {
  BONE_DELAY_SECONDS,
  BONE_TRAVEL_SECONDS,
  createEffects,
  MAX_BONE_FLIGHTS,
  updateEffects,
} from '../../src/drawing/effects';
import { stepEffects } from '../../src/drawing/effectsStep';
import { computeView, project } from '../../src/drawing/projection';
import { blendPicture, createMotionMemory, holdParticles } from '../../src/drawing/smoothMotion';
import type { DemonKind } from '../../src/rules/demons';
import { createGame, type GameEvent } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';
import { TICK_SECONDS } from '../../src/rules/world';
import { recordCalls } from './recordingCanvas';

const VIEW = computeView(390, 780);

/** A demon of a kind dying, or being scattered, ten ahead. */
function death(
  kind: DemonKind,
  type: 'demonKilled' | 'demonScattered' = 'demonKilled',
): GameEvent {
  return { type, demonId: 1, kind, x: 0.4, distance: 10 };
}

/** Effects just after these events. */
function after(...events: GameEvent[]) {
  const effects = createEffects(createSeededRandom(1));
  updateEffects(effects, events, TICK_SECONDS);
  return effects;
}

describe('bone flights', () => {
  it.each([
    ['grunt', 1],
    ['runner', 1],
    ['brute', 3],
    ['shieldBearer', 3],
    ['splitter', 3],
    ['spitter', 3],
    ['summoner', 3],
    ['splitling', 0],
    ['bonecaller', 10],
    ['bulwark', 10],
    ['ossuaryKing', 10],
  ] as const)('sends bones for a killed %s: %i', (kind, count) => {
    expect(after(death(kind)).boneFlights).toHaveLength(count);
  });

  it('sends none for a demon that gets through or is scattered', () => {
    const reached: GameEvent = {
      type: 'demonReachedHero',
      hurt: 8,
      demonId: 1,
      kind: 'brute',
      x: 0,
      distance: 0,
    };

    expect(after(reached, death('brute', 'demonScattered')).boneFlights).toEqual([]);
  });

  it('sends none in a run whose bones are not kept', () => {
    const effects = createEffects(createSeededRandom(1), false);
    updateEffects(effects, [death('brute')], TICK_SECONDS);

    expect(effects.boneFlights).toEqual([]);
  });

  it('keeps only the newest at the cap', () => {
    const effects = after(...Array.from({ length: 30 }, () => death('grunt')));
    expect(effects.boneFlights).toHaveLength(MAX_BONE_FLIGHTS);

    updateEffects(effects, [{ ...death('grunt'), x: -0.7 } as GameEvent], TICK_SECONDS);
    expect(effects.boneFlights).toHaveLength(MAX_BONE_FLIGHTS);
    expect(effects.boneFlights.at(-1)!.x).toBe(-0.7);
  });

  it('spreads the bones of one demon apart, and ages them away', () => {
    const effects = after(death('brute'));
    const [first, second] = effects.boneFlights;
    expect(first!.bow).not.toBe(second!.bow);
    expect(first!.secondsLeft).not.toBe(second!.secondsLeft);

    updateEffects(effects, [], BONE_TRAVEL_SECONDS + BONE_DELAY_SECONDS);
    expect(effects.boneFlights).toEqual([]);
  });

  it('starts where the demon died and ends at the chest of the hero as drawn', () => {
    const flight = after(death('grunt')).boneFlights[0]!;
    const start = project(VIEW, flight.x, flight.distance, 0.15);
    const waiting = bonePoseOf(VIEW, flight, 0);
    expect(Math.abs(waiting.x - start.x)).toBeLessThan(VIEW.halfWidth * 0.05);
    expect(waiting.y).toBeCloseTo(start.y);

    for (const heroX of [-0.8, 0.8]) {
      const chest = project(VIEW, heroX, 0, 0.2);
      const arrived = bonePoseOf(VIEW, { ...flight, secondsLeft: 0 }, heroX);
      expect(arrived.x).toBeCloseTo(chest.x);
      expect(arrived.y).toBeCloseTo(chest.y);
    }
  });

  it('draws each bone, and none for people who ask for less motion', () => {
    const { boneFlights } = after(death('brute'));
    const drawn = (calm: boolean) =>
      recordCalls((context) => drawBoneFlights(context, VIEW, boneFlights, 0, calm)).calls;

    expect(drawn(false).filter(({ name }) => name === 'fill')).toHaveLength(3);
    expect(drawn(true)).toEqual([]);
  });

  it('is drawn partway between two steps, and holds still while held', () => {
    const effects = after(death('grunt'));
    const memory = createMotionMemory();
    const game = createGame(1);
    const before = effects.boneFlights[0]!.secondsLeft;
    stepEffects(memory, effects, [], TICK_SECONDS);
    const drawnSeconds = (fraction: number) =>
      blendPicture(memory, game, effects, fraction).effects.boneFlights[0]!.secondsLeft;

    expect(drawnSeconds(0.25)).toBeCloseTo(before - TICK_SECONDS * 0.25, 10);
    holdParticles(memory);
    expect(drawnSeconds(0.9)).toBeCloseTo(before - TICK_SECONDS * 0.25, 10);
    // Only what is drawn is blended, never the mark itself.
    expect(effects.boneFlights[0]!.secondsLeft).toBeCloseTo(before - TICK_SECONDS, 10);
  });
});
