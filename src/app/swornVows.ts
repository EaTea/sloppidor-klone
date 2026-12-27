/**
 * Which of the bought vows are on. Pure: vowsStorage.ts remembers the list and
 * src/main.ts hands it to the run. Vows need no slot, so each is switched on or
 * off by itself.
 *
 *   stored list --allowedVows--> vows on --setupWithVows--> run
 *                                  ^  |
 *                                  `--' toggleSworn (the player's choice)
 */
import type { VowKind } from '../rules/vows';
import { ownedVows, type UnlockKind } from './unlocks';

/**
 * The list after the player presses a vow: one that is on is put down, any other
 * is taken. For the choice on the unlock screen.
 */
export function toggleSworn(vows: readonly VowKind[], vow: VowKind): VowKind[] {
  return vows.includes(vow) ? vows.filter((kind) => kind !== vow) : [...vows, vow];
}

/**
 * The part of a list that may really be on, going by what is bought: owned vows
 * only, each once, in the order they are sold. A remembered list goes through
 * this before a run, since storage is not trusted.
 */
export function allowedVows(vows: readonly VowKind[], unlocked: readonly UnlockKind[]): VowKind[] {
  return ownedVows(unlocked).filter((vow) => vows.includes(vow));
}
