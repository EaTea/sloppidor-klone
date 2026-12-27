/**
 * Which of the bought relics go into a run. Pure: carriedRelicsStorage.ts
 * remembers the list and src/main.ts hands it to the run. The list is kept
 * oldest first, which decides what is put down when the slots are full.
 *
 *   stored list --allowedCarried--> carried --setupWithRelics--> run
 *                                     ^  |
 *                                     `--' toggleCarried (the player's choice)
 */
import type { RelicKind } from '../rules/relics';
import { ownedRelics, relicSlots, type UnlockKind } from './unlocks';

/**
 * The list after the player picks a relic: one already carried is put down, any
 * other is picked up, putting down the oldest if there is no room. For the
 * choice on the unlock screen. `slots` is at least 1 (see `relicSlots`).
 */
export function toggleCarried(
  carried: readonly RelicKind[],
  relic: RelicKind,
  slots: number,
): RelicKind[] {
  if (carried.includes(relic)) {
    return carried.filter((kind) => kind !== relic);
  }

  return [...carried, relic].slice(-slots);
}

/**
 * The part of a list that may really be carried, going by what is bought: owned
 * relics only, each once, and the newest if there are more than the slots. A
 * remembered list goes through this before a run, since storage is not trusted.
 */
export function allowedCarried(
  carried: readonly RelicKind[],
  unlocked: readonly UnlockKind[],
): RelicKind[] {
  const owned = ownedRelics(unlocked);

  return carried
    .filter((relic, index) => owned.includes(relic) && carried.lastIndexOf(relic) === index)
    .slice(-relicSlots(unlocked));
}
