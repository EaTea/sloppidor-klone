/**
 * The seed of a run, which may be given in the page address (`?seed=123`) so
 * that the same waves and gates can be played again, as the end-to-end tests do.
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
