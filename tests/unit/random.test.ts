import { describe, expect, it } from 'vitest';
import { createSeededRandom, type RandomSource } from '../../src/rules/random';

/** Draws the next `count` numbers, so tests can compare whole sequences. */
function take(random: RandomSource, count: number): number[] {
  return Array.from({ length: count }, () => random());
}

describe('createSeededRandom', () => {
  it('repeats the same sequence for the same seed', () => {
    expect(take(createSeededRandom(42), 20)).toEqual(take(createSeededRandom(42), 20));
  });

  it('gives different sequences for different seeds', () => {
    expect(take(createSeededRandom(1), 20)).not.toEqual(take(createSeededRandom(2), 20));
  });

  it('moves on to a new number on each call', () => {
    const numbers = take(createSeededRandom(7), 100);

    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('stays within [0, 1), including for unusual seeds', () => {
    for (const seed of [0, 1, -1, 123456789, 0xffffffff]) {
      for (const number of take(createSeededRandom(seed), 10_000)) {
        expect(number).toBeGreaterThanOrEqual(0);
        expect(number).toBeLessThan(1);
      }
    }
  });
});
