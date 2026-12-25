/**
 * Keeps the progress towards unlocks from one visit to the next, in the
 * browser's local storage. What is stored is its own type, with a version, apart
 * from the game's types (see progress.ts):
 *
 *   Progress --serialise--> '{"version":1,"bones":123,"hasBeatenKing":false}'
 *            <----parse----
 *
 * As with best scores (bestScoresStorage.ts), storage may be empty, damaged,
 * old, full or blocked, and none of that may stop the game.
 *
 * Bones will be spent one day, so two records are never merged by taking the
 * larger: a run's bones are added to what is stored at that moment.
 */
import { loadBestScores } from './bestScoresStorage';
import type { StorageSource } from './loadoutStorage';
import {
  addFinishedRun,
  MOST_BONES,
  NO_PROGRESS,
  type FinishedRunBones,
  type Progress,
  type ProgressUpdate,
} from './progress';

/** The key; named for this game, since sites on one host share storage. */
export const PROGRESS_STORAGE_KEY = 'ossuary-run:progress';

const STORED_VERSION = 1;

/** The stored form of the progress. */
interface StoredProgress {
  version: typeof STORED_VERSION;
  bones: number;
  hasBeatenKing: boolean;
}

/** What the page holds: the progress, the last run's part in it, and what is unsaved. */
export interface ProgressRecord extends ProgressUpdate {
  /**
   * Bones counted in `progress` that no write has yet put in storage, because
   * the browser refused. They are added to what is stored when it next allows.
   */
  unsavedBones: number;
}

/** A stored text as an object, with whatever fields it has; null if it is not one. */
function parseFields(text: string | null): Record<string, unknown> | null {
  if (text === null) {
    return null;
  }

  try {
    const stored: unknown = JSON.parse(text);
    return typeof stored === 'object' && stored !== null
      ? (stored as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * The text to store for the progress. `replaced` is the text it takes the place
 * of: fields of it that this version of the game does not know are kept, since a
 * page left open from before an update must not wipe what a newer one stored.
 */
export function serialiseProgress(progress: Progress, replaced: string | null = null): string {
  const stored: StoredProgress = {
    version: STORED_VERSION,
    bones: progress.bones,
    hasBeatenKing: progress.hasBeatenKing,
  };
  const before = parseFields(replaced);

  return JSON.stringify(before?.['version'] === STORED_VERSION ? { ...before, ...stored } : stored);
}

/**
 * The progress in a stored text; null if there is none, it cannot be read or it
 * is of another version. A damaged field counts as none, keeping the other.
 */
export function parseProgress(text: string | null): Progress | null {
  const fields = parseFields(text);
  if (fields?.['version'] !== STORED_VERSION) {
    return null;
  }

  const bones = fields['bones'];
  const areBonesPlausible =
    typeof bones === 'number' && Number.isInteger(bones) && bones >= 0 && bones <= MOST_BONES;

  return {
    bones: areBonesPlausible ? bones : 0,
    hasBeatenKing: fields['hasBeatenKing'] === true,
  };
}

/** True for a text stored by a newer version of the game, which is not ours to replace. */
function isFromNewerGame(text: string | null): boolean {
  const version = parseFields(text)?.['version'];

  return typeof version === 'number' && version > STORED_VERSION;
}

/** What is stored, or null if there is nothing or storage is blocked. */
function readProgress(storage: StorageSource): Progress | null {
  try {
    return parseProgress(storage().getItem(PROGRESS_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Stores the progress. False if the browser or a newer record does not allow it. */
function writeProgress(storage: StorageSource, progress: Progress): boolean {
  try {
    const replaced = storage().getItem(PROGRESS_STORAGE_KEY);
    if (isFromNewerGame(replaced)) {
      return false;
    }

    storage().setItem(PROGRESS_STORAGE_KEY, serialiseProgress(progress, replaced));
    return true;
  } catch {
    // Blocked or full.
    return false;
  }
}

/**
 * The progress as it stands: what is stored, plus the bones this page could not
 * store; or what the page knows, if nothing can be read. A beaten King stays
 * beaten whoever says so. A remembered fastest win says so too, for players who
 * won before bones were kept.
 */
function currentProgress(
  storage: StorageSource,
  known: Pick<ProgressRecord, 'progress' | 'unsavedBones'>,
): Progress {
  const stored = readProgress(storage);
  const hasRememberedWin = loadBestScores(storage).fastestWinSeconds !== null;

  return {
    bones: stored ? stored.bones + known.unsavedBones : known.progress.bones,
    hasBeatenKing:
      known.progress.hasBeatenKing || stored?.hasBeatenKing === true || hasRememberedWin,
  };
}

/** The remembered progress. Called by src/main.ts as it starts. */
export function loadProgress(storage: StorageSource): ProgressRecord {
  return {
    progress: currentProgress(storage, { progress: NO_PROGRESS, unsavedBones: 0 }),
    gathered: 0,
    unsavedBones: 0,
  };
}

/**
 * Saves a finished run's bones, if the browser allows. Called by src/main.ts
 * when a run that gives bones ends.
 *
 * Storage is read again just before it is written, so that what another open tab
 * has saved since is added to and not overwritten. Bones that cannot be stored
 * are still held until the page is closed.
 */
export function recordRunBones(
  storage: StorageSource,
  known: ProgressRecord,
  run: FinishedRunBones,
): ProgressRecord {
  const before = currentProgress(storage, known);
  const update = addFinishedRun(before, run);
  const isStored = writeProgress(storage, update.progress);

  return {
    ...update,
    unsavedBones: isStored ? 0 : known.unsavedBones + update.progress.bones - before.bones,
  };
}
