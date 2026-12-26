/**
 * What bones can buy. Pure data and questions about it: progress.ts does the
 * buying, progressStorage.ts remembers what was bought, and src/main.ts asks
 * which loadouts are open.
 *
 *   UNLOCKS --bought (Progress.unlocked)--> openLoadouts --> loadout picker
 */
import { FREE_LOADOUTS, LOADOUTS, type LoadoutKind } from '../rules/loadouts';

/** The name a purchase is remembered by. */
export type UnlockKind = 'lancer' | 'stormcaller';

/** One thing for sale. */
export interface Unlock {
  /** The name shown to the player. */
  name: string;
  /** Which part of the list it belongs to. */
  sort: 'Loadout';
  /** In bones. */
  price: number;
  /** The loadout that buying it opens. */
  loadout: LoadoutKind;
}

/** Everything for sale, in the order it is shown. */
export const UNLOCKS: Record<UnlockKind, Unlock> = {
  lancer: { name: LOADOUTS.lancer.name, sort: 'Loadout', price: 800, loadout: 'lancer' },
  stormcaller: {
    name: LOADOUTS.stormcaller.name,
    sort: 'Loadout',
    price: 800,
    loadout: 'stormcaller',
  },
};

/** True if a name, from outside the program, is of something this game sells. */
export function isUnlockKind(name: unknown): name is UnlockKind {
  // `hasOwn`, so that names such as "toString" are not mistaken for unlocks.
  return typeof name === 'string' && Object.hasOwn(UNLOCKS, name);
}

/**
 * The loadouts a player may pick: the free ones and those bought, in the order
 * of LOADOUTS. Takes `Progress.unlocked`.
 */
export function openLoadouts(unlocked: readonly UnlockKind[]): LoadoutKind[] {
  const bought = unlocked.map((kind) => UNLOCKS[kind].loadout);

  return (Object.keys(LOADOUTS) as LoadoutKind[]).filter(
    (loadout) => FREE_LOADOUTS.includes(loadout) || bought.includes(loadout),
  );
}
