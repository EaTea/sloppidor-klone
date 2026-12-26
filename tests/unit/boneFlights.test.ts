/** The bones seen flying from a dead demon to the hero: decoration only. */
import { describe, expect, it } from 'vitest';
import { bonePoseOf, drawBoneFlights } from '../../src/drawing/boneFlights';
import { GOLD } from '../../src/drawing/colours';
import {
  BONE_DELAY_SECONDS,
  BONE_HOP_SECONDS,
  BONE_TRAVEL_SECONDS,
  BONES_GLOW_SECONDS,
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

  it('sends no more at the cap, but always those of a boss', () => {
    const effects = after(...Array.from({ length: 40 }, () => death('grunt')));
    const inTheAir = [...effects.boneFlights];
    expect(inTheAir).toHaveLength(MAX_BONE_FLIGHTS);

    updateEffects(effects, [death('brute')], TICK_SECONDS);
    expect(effects.boneFlights).toEqual(inTheAir);

    updateEffects(effects, [death('bulwark')], TICK_SECONDS);
    expect(effects.boneFlights).toHaveLength(MAX_BONE_FLIGHTS + 10);
  });

  it('still brings bones home, and lights the count, under a long run of kills', () => {
    const effects = createEffects(createSeededRandom(1));
    const kills = [death('brute'), death('brute')];
    let wasLit = false;
    for (let seconds = 0; seconds < BONE_TRAVEL_SECONDS * 2; seconds += TICK_SECONDS) {
      updateEffects(effects, kills, TICK_SECONDS);
      wasLit ||= effects.bonesGlow > 0;
    }

    // At some moment: they come home in crowds, with a gap between.
    expect(wasLit).toBe(true);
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

  it('hops above the demon, hangs, then swoops down ever faster', () => {
    const flight = after(death('grunt')).boneFlights[0]!;
    /** The pose `age` seconds after the hop begins. */
    const at = (age: number) =>
      bonePoseOf(VIEW, { ...flight, secondsLeft: BONE_TRAVEL_SECONDS - age }, 0);

    const top = at(BONE_HOP_SECONDS);
    expect(at(0).y - top.y).toBeGreaterThan(30);
    expect(at(BONE_HOP_SECONDS - 0.05).y).toBeCloseTo(top.y);

    const fallen = [0.2, 0.4, 0.6].map((share) => at(BONE_HOP_SECONDS + share * 0.55).y);
    expect(fallen[1]! - fallen[0]!).toBeGreaterThan(fallen[0]! - top.y);
    expect(fallen[2]! - fallen[1]!).toBeGreaterThan(fallen[1]! - fallen[0]!);
  });

  it('moves without a jump from the first moment to the last', () => {
    const flight = after(death('grunt')).boneFlights[0]!;
    const poses = Array.from({ length: 81 }, (_, step) =>
      bonePoseOf(VIEW, { ...flight, secondsLeft: BONE_TRAVEL_SECONDS * (1 - step / 80) }, -0.5),
    );

    for (const [index, pose] of poses.slice(1).entries()) {
      const before = poses[index]!;
      expect(Math.hypot(pose.x - before.x, pose.y - before.y)).toBeLessThan(20);
    }
  });

  it('is never drawn shorter than 22 px on a phone, until it shrinks into the hero', () => {
    const flight = { ...after(death('grunt')).boneFlights[0]!, distance: 60 };

    expect(bonePoseOf(VIEW, flight, 0).length).toBe(22);
  });

  it('trails gold on the swoop only, and rings the hero on arrival', () => {
    const flight = after(death('grunt')).boneFlights[0]!;
    const fills = (secondsLeft: number, glow = 0) =>
      recordCalls((context) =>
        drawBoneFlights(context, VIEW, [{ ...flight, secondsLeft }], 0, false, glow),
      ).calls;
    const count = (calls: ReturnType<typeof fills>, wanted: string) =>
      calls.filter(({ name }) => name === wanted).length;

    expect(count(fills(BONE_TRAVEL_SECONDS), 'fill')).toBe(1);
    expect(count(fills(0.2), 'fill')).toBe(2);
    expect(count(fills(0.2, 0.2), 'stroke')).toBe(count(fills(0.2), 'stroke') + 1);

    // The trail comes before its bone, and the ring before both.
    const [trail] = fills(0.2).filter(({ name }) => name === 'fill');
    expect(Number(trail!.alpha)).toBeGreaterThan(0.5);
    const [ring, rim] = fills(0.2, 0.3).filter(({ name }) => name === 'stroke');
    expect(Number(ring!.alpha)).toBeGreaterThan(0.5);
    expect([ring!.strokeColour, rim!.strokeColour]).toEqual([GOLD, GOLD]);
  });

  it('lights the count when a bone arrives, not before', () => {
    const effects = after(death('grunt'));
    updateEffects(effects, [], BONE_TRAVEL_SECONDS / 2);
    expect(effects.bonesGlow).toBe(0);

    updateEffects(effects, [], BONE_TRAVEL_SECONDS);
    expect(effects.bonesGlow).toBe(BONES_GLOW_SECONDS);
    updateEffects(effects, [], BONES_GLOW_SECONDS);
    expect(effects.bonesGlow).toBe(0);
  });

  it('never flashes more than three times a second, however they arrive', () => {
    for (const stepsApart of [2, 5, 19, 21, 22, 23, 40]) {
      const effects = createEffects(createSeededRandom(1));
      let flashes = 0;
      let rings = 0;
      let wasLit = false;
      let ringBefore = 0;
      for (let step = 0; step < 600; step += 1) {
        updateEffects(effects, step % stepsApart === 0 ? [death('grunt')] : [], TICK_SECONDS);
        const isLit = effects.bonesGlow > 0;
        flashes += isLit && !wasLit ? 1 : 0;
        wasLit = isLit;
        rings += effects.bonesRing > ringBefore ? 1 : 0;
        ringBefore = effects.bonesRing;
      }

      // Ten seconds' worth.
      expect(flashes).toBeGreaterThan(0);
      expect(flashes).toBeLessThanOrEqual(30);
      expect(rings).toBeGreaterThan(0);
      expect(rings).toBeLessThanOrEqual(30);
    }
  });

  it('never lights the count in a run whose bones are not kept', () => {
    const effects = createEffects(createSeededRandom(1), false);
    updateEffects(effects, [death('brute')], TICK_SECONDS);
    updateEffects(effects, [], BONE_TRAVEL_SECONDS);

    expect(effects.bonesGlow).toBe(0);
  });

  it('draws each bone, and none for people who ask for less motion', () => {
    const { boneFlights } = after(death('brute'));
    const drawn = (calm: boolean) =>
      recordCalls((context) => drawBoneFlights(context, VIEW, boneFlights, 0, calm, 0.2)).calls;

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
