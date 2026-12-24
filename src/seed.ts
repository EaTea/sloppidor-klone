/**
 * The seed of a run, which may be given in the page address (`?seed=123`) so
 * that the same waves can be played again, as the end-to-end tests do. Gates
 * repeat as well if the run is played the same way (see `createGame`).
 */

/**
 * Reads the seed from the address's query part. Returns null if there is none
 * or it is not a whole number, leaving the caller to pick one. Only the low 32
 * bits matter to the random source.
 */
export function parseSeed(query: string): number | null {
  const text = new URLSearchParams(query).get('seed');

  return text !== null && /^\d+$/.test(text) ? Number(text) >>> 0 : null;
}

/**
 * The seed for a new run: the one in the address, so that every run of the
 * visit repeats it, or else a fresh one from `random`. Called by src/main.ts.
 */
export function chooseSeed(query: string, random: () => number): number {
  return parseSeed(query) ?? Math.floor(random() * 2 ** 32);
}
