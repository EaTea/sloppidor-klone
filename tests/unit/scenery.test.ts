import { describe, expect, it } from 'vitest';
import {
  embersAt,
  flameHeight,
  hashOf,
  planSlice,
  SLICE_LENGTH,
  slicesAt,
} from '../../src/drawing/scenery';

describe('hashOf', () => {
  it('gives the same number for the same place, from 0 up to 1', () => {
    for (let number = -3; number < 200; number += 1) {
      const value = hashOf(number, 5);
      expect(value).toBe(hashOf(number, 5));
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(hashOf(1, 1)).not.toBe(hashOf(2, 1));
    expect(hashOf(1, 1)).not.toBe(hashOf(1, 2));
  });
});

describe('slicesAt', () => {
  it('keeps a stretch of corridor its number, and so its look, as it scrolls', () => {
    /** Where in the world each numbered slice begins. */
    const startsAt = (scroll: number): Map<number, number> =>
      new Map(slicesAt(scroll).map((slice) => [slice.number, slice.nearDistance + scroll]));
    const before = startsAt(10);

    for (const scroll of [10.01, 11.99, 12, 12.01, 17.5]) {
      for (const [number, start] of startsAt(scroll)) {
        expect(start).toBeCloseTo(number * SLICE_LENGTH);
        if (before.has(number)) {
          expect(start).toBeCloseTo(before.get(number)!);
        }
      }
    }
  });

  it('runs from far to near', () => {
    const distances = slicesAt(7).map((slice) => slice.nearDistance);

    expect(distances).toEqual([...distances].sort((first, second) => second - first));
  });
});

describe('planSlice', () => {
  it('plans a slice the same way every time, and not all slices alike', () => {
    expect(planSlice(42)).toEqual(planSlice(42));
    const niches = new Set(Array.from({ length: 40 }, (_unused, at) => planSlice(at).niches[0]));
    expect(niches.size).toBe(4);
  });

  it('gives a slice a rib, torches or niches', () => {
    for (let number = 0; number < 8; number += 1) {
      const { hasRib, hasTorches, hasNiches } = planSlice(number);
      expect([hasRib, hasTorches, hasNiches].filter(Boolean)).toHaveLength(1);
    }
  });
});

describe('with reduced motion', () => {
  it('holds the flames still, which otherwise flicker', () => {
    const heights = (calm: boolean): Set<number> =>
      new Set([0, 0.1, 0.2, 0.3, 0.4].map((seconds) => flameHeight(3, seconds, calm)));

    expect(heights(true)).toEqual(new Set([1]));
    expect(heights(false).size).toBeGreaterThan(1);
  });

  it('has no embers, which otherwise stay ahead of the hero and by the walls', () => {
    expect(embersAt(100, 20, true)).toEqual([]);

    const embers = embersAt(100, 20, false);
    expect(embers.length).toBeGreaterThan(0);
    for (const ember of embers) {
      expect(ember.distance).toBeGreaterThanOrEqual(0);
      expect(Math.abs(ember.x)).toBeGreaterThan(0.7);
    }
  });
});
