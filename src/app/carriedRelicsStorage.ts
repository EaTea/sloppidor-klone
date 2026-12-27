/**
 * Remembers the relics carried from one visit to the next, in the browser's
 * local storage. What is stored is its own type, with a version, apart from the
 * game's types:
 *
 *   RelicKind[] --serialise--> '{"version":1,"relics":["hollowBones"]}' --parse--> RelicKind[]
 *
 * Storage may be empty, old, damaged or blocked (listStorage.ts copes), and then
 * nothing is carried.
 * What is read is not checked against what is bought; see `allowedCarried`.
 */
import { isRelicKind, type RelicKind } from '../rules/relics';
import { createStoredList, parseStoredList } from './listStorage';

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
  const field: keyof StoredCarriedRelics = 'relics';

  return parseStoredList(text, STORED_VERSION, field).filter(isRelicKind);
}

const storedRelics = createStoredList<RelicKind>({
  key: RELICS_STORAGE_KEY,
  serialise: serialiseCarriedRelics,
  parse: parseCarriedRelics,
});

/** The remembered list, or none. Called by src/main.ts as it starts. */
export const loadCarriedRelics = storedRelics.load;

/**
 * The list as it now stands, since another tab may have changed it (see
 * `StoredList`). Called by src/main.ts as the unlock screen opens.
 */
export const refreshCarriedRelics = storedRelics.refresh;

/** Remembers a carried list, if the browser allows. For the choice of relics. */
export const saveCarriedRelics = storedRelics.save;
