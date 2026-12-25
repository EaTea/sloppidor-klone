import { describe, expect, it } from 'vitest';
import {
  createEffects,
  hurtFlashAlpha,
  MAX_PARTICLES,
  shakeOffset,
  SPLIT_SECONDS,
  updateEffects,
} from '../../src/drawing/effects';
import type { DemonKind } from '../../src/rules/demons';
import type { GameEvent } from '../../src/rules/game';
import { createSeededRandom } from '../../src/rules/random';

/** An event about a demon of a kind, somewhere down the corridor. */
function about(type: 'demonHit' | 'demonKilled', kind: DemonKind = 'grunt'): GameEvent {
  return { type, demonId: 1, kind, x: 0, distance: 5 };
}

/** The event of a demon getting through. */
const BREAKTHROUGH: GameEvent = {
  type: 'demonReachedHero',
  hurt: 8,
  demonId: 1,
  kind: 'grunt',
  x: 0,
  distance: 0,
};

describe('demon effects', () => {
  it('flashes a hit demon briefly', () => {
    const effects = createEffects(createSeededRandom(1));
    updateEffects(effects, [about('demonHit')], 1 / 60);
    expect(effects.flashes.has(1)).toBe(true);
    expect(effects.particles).toHaveLength(2);

    updateEffects(effects, [], 0.1);
    expect(effects.flashes.size).toBe(0);
  });

  it('bursts on a kill and lets the particles die', () => {
    const effects = createEffects(createSeededRandom(1));
    updateEffects(effects, [about('demonKilled')], 1 / 60);
    expect(effects.particles).toHaveLength(15);
    expect(effects.shake).toBe(0);

    updateEffects(effects, [], 0.6);
    expect(effects.particles).toEqual([]);
  });

  it('never holds more particles than the cap', () => {
    const effects = createEffects(createSeededRandom(1));
    const kills = Array.from({ length: 30 }, () => about('demonKilled', 'brute'));
    updateEffects(effects, kills, 1 / 60);

    expect(effects.particles).toHaveLength(MAX_PARTICLES);
  });

  it.each([
    ['a brute kill', about('demonKilled', 'brute'), 7],
    ['a demon getting through', BREAKTHROUGH, 10],
  ])('shakes on %s, then settles', (_name, event, strength) => {
    const effects = createEffects(() => 1);
    updateEffects(effects, [event], 1 / 60);

    expect(shakeOffset(effects, false)).toEqual({ x: strength, y: strength });
    updateEffects(effects, [], 1);
    expect(shakeOffset(effects, false)).toEqual({ x: 0, y: 0 });
  });

  it('flashes pale when the hero is hurt, gently under reduced motion, then fades', () => {
    const effects = createEffects(() => 1);
    updateEffects(effects, [BREAKTHROUGH], 1 / 60);

    expect(hurtFlashAlpha(effects, false)).toBeCloseTo(0.35, 10);
    expect(hurtFlashAlpha(effects, true)).toBeCloseTo(0.1, 10);

    updateEffects(effects, [], 0.5);
    expect(hurtFlashAlpha(effects, false)).toBe(0);
  });

  it('treats a hit from an enemy shot like a demon getting through', () => {
    const effects = createEffects(() => 1);
    updateEffects(effects, [{ type: 'enemyShotHitHero', x: 0, hurt: 10 }], 1 / 60);

    expect(shakeOffset(effects, false)).toEqual({ x: 10, y: 10 });
    expect(hurtFlashAlpha(effects, false)).toBeCloseTo(0.35, 10);
  });

  it('spits a few specks where an enemy shot is fired, and no more', () => {
    const effects = createEffects(() => 1);
    updateEffects(effects, [{ type: 'enemyShotFired', x: 0, distance: 20 }], 1 / 60);

    expect(effects.particles).toHaveLength(5);
    expect(shakeOffset(effects, false)).toEqual({ x: 0, y: 0 });
    expect(hurtFlashAlpha(effects, false)).toBe(0);
  });

  it('does not shake under reduced motion', () => {
    const effects = createEffects(() => 1);
    updateEffects(effects, [BREAKTHROUGH], 1 / 60);

    expect(shakeOffset(effects, true)).toEqual({ x: 0, y: 0 });
  });
});

describe('a splitter dying', () => {
  it('is seen coming apart for a moment, and only a splitter', () => {
    const effects = createEffects(createSeededRandom(1));
    updateEffects(effects, [about('demonKilled', 'splitling'), about('demonKilled')], 0.01);
    expect(effects.splits).toEqual([]);

    updateEffects(effects, [about('demonKilled', 'splitter')], 0.01);
    expect(effects.splits).toEqual([{ x: 0, distance: 5, secondsLeft: SPLIT_SECONDS }]);

    updateEffects(effects, [], SPLIT_SECONDS);
    expect(effects.splits).toEqual([]);
  });
});
