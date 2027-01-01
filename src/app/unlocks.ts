/**
 * What bones can buy. Pure data and questions about it: progress.ts does the
 * buying, progressStorage.ts remembers what was bought, src/main.ts asks which
 * loadouts are open, carriedRelics.ts which relics may be carried
 * and swornVows.ts which vows may be taken.
 *
 *   UNLOCKS --bought (Progress.unlocked)--> openLoadouts --> loadout picker
 *                                     |
 *                                     +--> ownedRelics, relicSlots --> carried relics
 *                                     +--> ownedVows --> vows taken
 *                                     `--> ownedWeapons --> what gates also offer
 */
import { FREE_LOADOUTS, LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { RELICS, type RelicKind } from '../rules/relics';
import { VOWS, type VowKind } from '../rules/vows';
import { WEAPONS, type WeaponKind } from '../rules/weapons';

/**
 * The name a purchase is remembered by. Relics, vows and weapons go by their own
 * names.
 */
export type UnlockKind =
  | 'lancer'
  | 'stormcaller'
  | 'graveSickle'
  | 'funeralBell'
  | 'boneSling'
  | RelicKind
  | 'secondRelic'
  | VowKind;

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
        sort: 'Weapon';
        /** The weapon that gates may offer once it is bought. */
        weapon: WeaponKind;
        /** The loadout that starts with it, which buying also opens. */
        loadout: LoadoutKind;
      }
    | {
        sort: 'Relic';
        /** The relic that may be carried once it is bought. */
        relic: RelicKind;
      }
    /** A second slot, so that two relics can be carried. */
    | { sort: 'Slot' }
    | {
        sort: 'Vow';
        /** The vow that may be taken once it is bought. */
        vow: VowKind;
      }
  );

/** The entry for a loadout, named as the loadout is. */
function loadoutUnlock(loadout: LoadoutKind, price: number): Unlock {
  return { name: LOADOUTS[loadout].name, sort: 'Loadout', price, loadout };
}

/** The entry for a weapon, named as the weapon is, with the loadout it brings. */
function weaponUnlock(weapon: WeaponKind, loadout: LoadoutKind, price: number): Unlock {
  return { name: WEAPONS[weapon].name, sort: 'Weapon', price, weapon, loadout };
}

/** The entry for a relic, named as the relic is. */
function relicUnlock(relic: RelicKind, price: number): Unlock {
  return { name: RELICS[relic].name, sort: 'Relic', price, relic };
}

/** The entry for a vow, named as the vow is. */
function vowUnlock(vow: VowKind, price: number): Unlock {
  return { name: VOWS[vow].name, sort: 'Vow', price, vow };
}

/** Everything for sale, in the order it is shown. */
export const UNLOCKS: Record<UnlockKind, Unlock> = {
  lancer: loadoutUnlock('lancer', 800),
  stormcaller: loadoutUnlock('stormcaller', 800),
  graveSickle: weaponUnlock('graveSickle', 'reaper', 2000),
  funeralBell: weaponUnlock('funeralBell', 'sexton', 2500),
  boneSling: weaponUnlock('boneSling', 'jester', 2000),
  crackedShields: relicUnlock('crackedShields', 1200),
  hollowBones: relicUnlock('hollowBones', 1200),
  faintCall: relicUnlock('faintCall', 1500),
  firstRites: relicUnlock('firstRites', 1500),
  secondBreath: relicUnlock('secondBreath', 2500),
  thinVeil: relicUnlock('thinVeil', 1500),
  secondRelic: { name: 'Second relic', sort: 'Slot', price: 3000 },
  restlessDead: vowUnlock('restlessDead', 1000),
  crownedInRage: vowUnlock('crownedInRage', 1500),
};

/** True if a name, from outside the program, is of something this game sells. */
export function isUnlockKind(name: unknown): name is UnlockKind {
  // `hasOwn`, so that names such as "toString" are not mistaken for unlocks.
  return typeof name === 'string' && Object.hasOwn(UNLOCKS, name);
}

/**
 * The loadouts a player may pick: the free ones and those bought, alone or with
 * a weapon, in the order of LOADOUTS. Takes `Progress.unlocked`.
 */
export function openLoadouts(unlocked: readonly UnlockKind[]): LoadoutKind[] {
  const bought = unlocked.flatMap((kind) => {
    const unlock = UNLOCKS[kind];
    return unlock.sort === 'Loadout' || unlock.sort === 'Weapon' ? [unlock.loadout] : [];
  });

  return (Object.keys(LOADOUTS) as LoadoutKind[]).filter(
    (loadout) => FREE_LOADOUTS.includes(loadout) || bought.includes(loadout),
  );
}

/**
 * The weapons that have been bought, in the order they are sold, whatever the
 * order they were bought in: gates pick from the pool by a seeded index, so its
 * order must not depend on the player's history (see rules/runSetup.ts).
 */
export function ownedWeapons(unlocked: readonly UnlockKind[]): WeaponKind[] {
  return (Object.keys(UNLOCKS) as UnlockKind[]).flatMap((kind) => {
    const unlock = UNLOCKS[kind];
    return unlock.sort === 'Weapon' && unlocked.includes(kind) ? [unlock.weapon] : [];
  });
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

/** The vows that have been bought, in the order they are sold. */
export function ownedVows(unlocked: readonly UnlockKind[]): VowKind[] {
  return (Object.keys(UNLOCKS) as UnlockKind[]).flatMap((kind) => {
    const unlock = UNLOCKS[kind];
    return unlock.sort === 'Vow' && unlocked.includes(kind) ? [unlock.vow] : [];
  });
}
