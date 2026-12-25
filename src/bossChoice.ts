/**
 * A boss to try out, which may be given in the page address (`?boss=bulwark`):
 * it comes a few seconds into the run.
 */
import { DEMONS, type BossKind } from './rules/demons';

/**
 * Reads the boss from the address's query part. Returns null if there is none or
 * the name is not a boss's. Called by src/main.ts when it makes a run.
 */
export function parseBoss(query: string): BossKind | null {
  const name = new URLSearchParams(query).get('boss');

  // `hasOwn`, so that names such as "toString" are not mistaken for bosses.
  const isBoss = name !== null && Object.hasOwn(DEMONS, name) && DEMONS[name as BossKind].boss;
  return isBoss ? (name as BossKind) : null;
}
