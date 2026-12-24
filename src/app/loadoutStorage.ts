/**
 * Remembers the loadout chosen from one visit to the next, in the browser's
 * local storage. What is stored is its own type, with a version, apart from the
 * game's types:
 *
 *   LoadoutKind --serialise--> '{"version":1,"loadout":"vigil"}' --parse--> LoadoutKind
 *
 * Storage may be empty, hold something old or damaged, or be blocked by the
 * browser (some throw on merely looking at `window.localStorage`). None of that
 * may stop the game, so every such case just forgets the choice.
 */
import { DEFAULT_LOADOUT, isLoadoutKind, type LoadoutKind } from '../rules/loadouts';

/** The key; named for this game, since sites on one host share storage. */
export const LOADOUT_STORAGE_KEY = 'ossuary-run:loadout';

const STORED_VERSION = 1;

/** The stored form of the choice. */
interface StoredLoadoutChoice {
  version: typeof STORED_VERSION;
  loadout: string;
}

/** The parts of the browser's `Storage` that are used. */
export type ChoiceStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** A way to reach the storage, called late so that a refusal can be caught. */
export type StorageSource = () => ChoiceStorage;

/** The text to store for a choice. */
export function serialiseLoadoutChoice(choice: LoadoutKind): string {
  const stored: StoredLoadoutChoice = { version: STORED_VERSION, loadout: choice };

  return JSON.stringify(stored);
}

/**
 * The choice in a stored text; null if there is none, it cannot be read, it is
 * of another version, or it names no loadout.
 */
export function parseLoadoutChoice(text: string | null): LoadoutKind | null {
  if (text === null) {
    return null;
  }

  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof stored !== 'object' || stored === null) {
    return null;
  }

  const { version, loadout } = stored as Partial<Record<keyof StoredLoadoutChoice, unknown>>;

  return version === STORED_VERSION && isLoadoutKind(loadout) ? loadout : null;
}

/** The remembered choice, or the default. Called by src/main.ts as it starts. */
export function loadLoadoutChoice(storage: StorageSource): LoadoutKind {
  try {
    return parseLoadoutChoice(storage().getItem(LOADOUT_STORAGE_KEY)) ?? DEFAULT_LOADOUT;
  } catch {
    return DEFAULT_LOADOUT;
  }
}

/** Remembers a choice, if the browser allows. Called by src/main.ts. */
export function saveLoadoutChoice(storage: StorageSource, choice: LoadoutKind): void {
  try {
    storage().setItem(LOADOUT_STORAGE_KEY, serialiseLoadoutChoice(choice));
  } catch {
    // Blocked or full: the choice still holds until the page is closed.
  }
}
