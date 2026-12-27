/**
 * Remembers the relics carried from one visit to the next, in the browser's
 * local storage. What is stored is its own type, with a version, apart from the
 * game's types:
 *
 *   RelicKind[] --serialise--> '{"version":1,"relics":["hollowBones"]}' --parse--> RelicKind[]
 *
 * As with the loadout choice (loadoutStorage.ts), storage may be empty, old,
 * damaged or blocked, and none of that may stop the game: nothing is carried.
 * What is read is not checked against what is bought; see `allowedCarried`.
 */
import { isRelicKind, type RelicKind } from '../rules/relics';
import type { StorageSource } from './loadoutStorage';

/** The key; named for this game, since sites on one host share storage. */
export const RELICS_STORAGE_KEY = 'ossuary-run:relics';

const STORED_VERSION = 1;

/** The stored form of the carried list. */
interface StoredCarriedRelics {
  version: typeof STORED_VERSION;
  /** Oldest first. */
  relics: string[];
}

/** The text to store for a carried list. */
export function serialiseCarriedRelics(carried: readonly RelicKind[]): string {
  const stored: StoredCarriedRelics = { version: STORED_VERSION, relics: [...carried] };

  return JSON.stringify(stored);
}

/**
 * The list in a stored text, without names that are no relic; empty if there is
 * none, it cannot be read or it is of another version.
 */
export function parseCarriedRelics(text: string | null): RelicKind[] {
  if (text === null) {
    return [];
  }

  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return [];
  }
  if (typeof stored !== 'object' || stored === null) {
    return [];
  }

  const { version, relics } = stored as Partial<Record<keyof StoredCarriedRelics, unknown>>;

  return version === STORED_VERSION && Array.isArray(relics) ? relics.filter(isRelicKind) : [];
}

/** The remembered list, or none. Called by src/main.ts as it starts. */
export function loadCarriedRelics(storage: StorageSource): RelicKind[] {
  try {
    return parseCarriedRelics(storage().getItem(RELICS_STORAGE_KEY));
  } catch {
    return [];
  }
}

/**
 * The list as it now stands, since another tab may have changed it. Where storage
 * is blocked or holds none, `present` is all there is, so it stays. Called by
 * src/main.ts as the unlock screen opens.
 */
export function refreshCarriedRelics(
  storage: StorageSource,
  present: readonly RelicKind[],
): RelicKind[] {
  try {
    const text = storage().getItem(RELICS_STORAGE_KEY);

    return text === null ? [...present] : parseCarriedRelics(text);
  } catch {
    return [...present];
  }
}

/** Remembers a carried list, if the browser allows. For the choice of relics. */
export function saveCarriedRelics(storage: StorageSource, carried: readonly RelicKind[]): void {
  try {
    storage().setItem(RELICS_STORAGE_KEY, serialiseCarriedRelics(carried));
  } catch {
    // Blocked or full: the choice still holds until the page is closed.
  }
}
