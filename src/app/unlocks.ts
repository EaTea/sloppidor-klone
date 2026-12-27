/**
 * What bones can buy. Pure data and questions about it: progress.ts does the
 * buying, progressStorage.ts remembers what was bought, src/main.ts asks which
 * loadouts are open, and carriedRelics.ts which relics may be carried.
 *
 *   UNLOCKS --bought (Progress.unlocked)--> openLoadouts --> loadout picker
 *                                     |
 *                                     `--> ownedRelics, relicSlots --> carried relics
 */
import { FREE_LOADOUTS, LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { RELICS, type RelicKind } from '../rules/relics';

/** The name a purchase is remembered by. A relic goes by its own name. */
export type UnlockKind = 'lancer' | 'stormcaller' | RelicKind | 'secondRelic';

/** What every thing for sale has. */
interface UnlockBase {
  /** The name shown to the player. */
  name: string;
  /** In bones. */
  price: number;
}

/** One thing for sale; `sort` says which part of the list it belongs to. */
export type Unlock = UnlockBase &
  (
    | {
        sort: 'Loadout';
        /** The loadout that buying it opens. */
        loadout: LoadoutKind;
      }
    | {
        sort: 'Relic';
        /** The relic that may be carried once it is bought. */
        relic: RelicKind;
      }
    /** A second slot, so that two relics can be carried. */
    | { sort: 'Slot' }
  );

/** The entry for a loadout, named as the loadout is. */
function loadoutUnlock(loadout: LoadoutKind, price: number): Unlock {
  return { name: LOADOUTS[loadout].name, sort: 'Loadout', price, loadout };
}

/** The entry for a relic, named as the relic is. */
function relicUnlock(relic: RelicKind, price: number): Unlock {
  return { name: RELICS[relic].name, sort: 'Relic', price, relic };
}

/** Everything for sale, in the order it is shown. */
export const UNLOCKS: Record<UnlockKind, Unlock> = {
  lancer: loadoutUnlock('lancer', 800),
  stormcaller: loadoutUnlock('stormcaller', 800),
  crackedShields: relicUnlock('crackedShields', 1200),
  hollowBones: relicUnlock('hollowBones', 1200),
  faintCall: relicUnlock('faintCall', 1500),
  firstRites: relicUnlock('firstRites', 1500),
  secondBreath: relicUnlock('secondBreath', 2500),
  secondRelic: { name: 'Second relic', sort: 'Slot', price: 3000 },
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
  const bought = unlocked.flatMap((kind) => {
    const unlock = UNLOCKS[kind];
    return unlock.sort === 'Loadout' ? [unlock.loadout] : [];
  });

  return (Object.keys(LOADOUTS) as LoadoutKind[]).filter(
    (loadout) => FREE_LOADOUTS.includes(loadout) || bought.includes(loadout),
  );
}

/** How many relics can be carried: one, or two once the second slot is bought. */
export function relicSlots(unlocked: readonly UnlockKind[]): number {
  return unlocked.includes('secondRelic') ? 2 : 1;
}

/** The relics that have been bought, in the order they are sold. */
export function ownedRelics(unlocked: readonly UnlockKind[]): RelicKind[] {
  return (Object.keys(UNLOCKS) as UnlockKind[]).flatMap((kind) => {
    const unlock = UNLOCKS[kind];
    return unlock.sort === 'Relic' && unlocked.includes(kind) ? [unlock.relic] : [];
  });
}
