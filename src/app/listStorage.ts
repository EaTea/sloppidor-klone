/**
 * What the remembered lists of choices share: the relics carried
 * (carriedRelicsStorage.ts) and the vows taken (vowsStorage.ts). Each of those
 * declares its own stored form; this reads and writes the text of it in the
 * browser's local storage.
 *
 * As with the loadout choice (loadoutStorage.ts), storage may be empty, old,
 * damaged or blocked, and none of that may stop the game.
 */
import type { StorageSource } from './loadoutStorage';

/**
 * The field of a stored text that should hold a list, as it is found, for the
 * caller to sift. Empty if there is no text, it cannot be read, it is of another
 * version or the field is no list.
 */
export function parseStoredList(text: string | null, version: number, field: string): unknown[] {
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

  const fields = stored as Record<string, unknown>;
  const list = fields[field];

  return fields['version'] === version && Array.isArray(list) ? list : [];
}

/** One remembered list: where it is kept and how it goes to and from its text. */
export interface ListFormat<Name> {
  key: string;
  serialise: (list: readonly Name[]) => string;
  parse: (text: string | null) => Name[];
}

/** The ways one list is read and written; each takes the storage to use. */
export interface StoredList<Name> {
  /** The remembered list, or none. For the start of a visit. */
  load: (storage: StorageSource) => Name[];
  /**
   * The list as it now stands, since another tab may have changed it. Where
   * storage is blocked or holds none, `present` is all there is, so it stays.
   */
  refresh: (storage: StorageSource, present: readonly Name[]) => Name[];
  /** Remembers a list, if the browser allows. */
  save: (storage: StorageSource, list: readonly Name[]) => void;
}

/** Makes the reading and writing of a list from its format. */
export function createStoredList<Name>({ key, serialise, parse }: ListFormat<Name>): StoredList<Name> {
  return {
    load(storage) {
      try {
        return parse(storage().getItem(key));
      } catch {
        return [];
      }
    },
    refresh(storage, present) {
      try {
        const text = storage().getItem(key);

        return text === null ? [...present] : parse(text);
      } catch {
        return [...present];
      }
    },
    save(storage, list) {
      try {
        storage().setItem(key, serialise(list));
      } catch {
        // Blocked or full: the choice still holds until the page is closed.
      }
    },
  };
}
