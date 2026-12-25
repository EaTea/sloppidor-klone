/**
 * Remembers whether the player wants sound, in the browser's local storage. What
 * is stored has its own versioned type, apart from the game's plain boolean:
 *
 *   isSoundOn --serialise--> '{"version":1,"sound":"off"}' --parse--> isSoundOn
 *
 * As for the loadout (loadoutStorage.ts), missing, damaged or blocked storage
 * never stops the game: sound is then on.
 */
import type { StorageSource } from './loadoutStorage';

/** The key; named for this game, since sites on one host share storage. */
export const SOUND_STORAGE_KEY = 'ossuary-run:sound';

const STORED_VERSION = 1;

/** The stored form of the choice. */
interface StoredSoundChoice {
  version: typeof STORED_VERSION;
  sound: 'on' | 'off';
}

/** The text to store for a choice. */
export function serialiseSoundChoice(isSoundOn: boolean): string {
  const stored: StoredSoundChoice = { version: STORED_VERSION, sound: isSoundOn ? 'on' : 'off' };

  return JSON.stringify(stored);
}

/** The choice in a stored text; null if there is none or it cannot be used. */
export function parseSoundChoice(text: string | null): boolean | null {
  let stored: unknown;
  try {
    stored = JSON.parse(text ?? 'null');
  } catch {
    return null;
  }
  if (typeof stored !== 'object' || stored === null) {
    return null;
  }

  const { version, sound } = stored as Partial<Record<keyof StoredSoundChoice, unknown>>;
  if (version !== STORED_VERSION || (sound !== 'on' && sound !== 'off')) {
    return null;
  }
  return sound === 'on';
}

/** Whether to play sound: what was chosen before, or yes. Called by src/main.ts. */
export function loadSoundChoice(storage: StorageSource): boolean {
  try {
    return parseSoundChoice(storage().getItem(SOUND_STORAGE_KEY)) ?? true;
  } catch {
    return true;
  }
}

/** Remembers a choice, if the browser allows. Called by src/main.ts. */
export function saveSoundChoice(storage: StorageSource, isSoundOn: boolean): void {
  try {
    storage().setItem(SOUND_STORAGE_KEY, serialiseSoundChoice(isSoundOn));
  } catch {
    // Blocked or full: the choice still holds until the page is closed.
  }
}
