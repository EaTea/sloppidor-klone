/**
 * Returns a number from 0 (inclusive) to 1 (exclusive). Game rules that need
 * chance take one of these as an argument instead of calling `Math.random`, so
 * that tests can repeat a run exactly.
 */
export type RandomSource = () => number;

/**
 * Creates a repeatable random source: the same seed always produces the same
 * sequence. Uses the mulberry32 algorithm, which is tiny and good enough for a
 * game (it is not suitable for anything security related).
 *
 * The seed is read as a 32-bit unsigned integer.
 */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0;

  /** Advances the generator's state and scrambles it into the next number. */
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    // Dividing by 2^32 keeps the result below 1.
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
