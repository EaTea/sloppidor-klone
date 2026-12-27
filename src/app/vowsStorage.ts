/**
 * Remembers the vows taken from one visit to the next, in the browser's local
 * storage. What is stored is its own type, with a version, apart from the game's
 * types:
 *
 *   VowKind[] --serialise--> '{"version":1,"vows":["restlessDead"]}' --parse--> VowKind[]
 *
 * Storage may be empty, old, damaged or blocked (listStorage.ts copes), and then
 * no vow is taken. What is read is not checked against what is bought; see
 * `allowedVows`.
 */
import { isVowKind, type VowKind } from '../rules/vows';
import { createStoredList, parseStoredList } from './listStorage';

/** The key; named for this game, since sites on one host share storage. */
export const VOWS_STORAGE_KEY = 'ossuary-run:vows';

const STORED_VERSION = 1;

/** The stored form of the vows taken. */
interface StoredVows {
  version: typeof STORED_VERSION;
  vows: string[];
}

/** The text to store for a list of vows. */
export function serialiseVows(vows: readonly VowKind[]): string {
  const stored: StoredVows = { version: STORED_VERSION, vows: [...vows] };

  return JSON.stringify(stored);
}

/**
 * The list in a stored text, without names that are no vow; empty if there is
 * none, it cannot be read or it is of another version.
 */
export function parseVows(text: string | null): VowKind[] {
  const field: keyof StoredVows = 'vows';

  return parseStoredList(text, STORED_VERSION, field).filter(isVowKind);
}

const storedVows = createStoredList<VowKind>({
  key: VOWS_STORAGE_KEY,
  serialise: serialiseVows,
  parse: parseVows,
});

/** The remembered vows, or none. Called by src/main.ts as it starts. */
export const loadVows = storedVows.load;

/**
 * The vows as they now stand, since another tab may have changed them (see
 * `StoredList`). Called by src/main.ts as the unlock screen opens.
 */
export const refreshVows = storedVows.refresh;

/** Remembers the vows taken, if the browser allows. For the choice of vows. */
export const saveVows = storedVows.save;
