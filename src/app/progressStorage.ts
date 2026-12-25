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

/** What the page holds: the progress, the last run's part in it, and its safety. */
export interface ProgressRecord extends ProgressUpdate {
  /**
   * False if the last write failed. Storage then lags behind the page, which
   * must go by its own count or it would lose that run's bones.
   */
  isStored: boolean;
}

/** The text to store for the progress. */
export function serialiseProgress(progress: Progress): string {
  const stored: StoredProgress = {
    version: STORED_VERSION,
    bones: progress.bones,
    hasBeatenKing: progress.hasBeatenKing,
  };

  return JSON.stringify(stored);
}

/**
 * The progress in a stored text; null if there is none, it cannot be read or it
 * is of another version. A damaged field counts as none, keeping the other.
 */
export function parseProgress(text: string | null): Progress | null {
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

  const fields = stored as Partial<Record<keyof StoredProgress, unknown>>;
  if (fields.version !== STORED_VERSION) {
    return null;
  }

  const { bones } = fields;
  const areBonesPlausible =
    typeof bones === 'number' && Number.isInteger(bones) && bones >= 0 && bones <= MOST_BONES;

  return {
    bones: areBonesPlausible ? bones : 0,
    hasBeatenKing: fields.hasBeatenKing === true,
  };
}

/** What is stored, or null if there is nothing or storage is blocked. */
function readProgress(storage: StorageSource): Progress | null {
  try {
    return parseProgress(storage().getItem(PROGRESS_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * The stored progress over what the page knows: stored bones replace the page's,
 * while a beaten King stays beaten whoever says so. A remembered fastest win
 * says so too, for players who won before bones were kept.
 */
function currentProgress(storage: StorageSource, known: Progress): Progress {
  const stored = readProgress(storage);
  const hasRememberedWin = loadBestScores(storage).fastestWinSeconds !== null;

  return {
    bones: stored?.bones ?? known.bones,
    hasBeatenKing: known.hasBeatenKing || stored?.hasBeatenKing === true || hasRememberedWin,
  };
}

/** The remembered progress. Called by src/main.ts as it starts. */
export function loadProgress(storage: StorageSource): ProgressRecord {
  return {
    progress: currentProgress(storage, NO_PROGRESS),
    gathered: 0,
    isStored: true,
  };
}

/**
 * Saves a finished run's bones, if the browser allows. Called by src/main.ts
 * when a run that gives bones ends.
 *
 * Storage is read again just before it is written, so that what another open tab
 * has saved since is added to and not overwritten.
 */
export function recordRunBones(
  storage: StorageSource,
  known: ProgressRecord,
  run: FinishedRunBones,
): ProgressRecord {
  const before = known.isStored ? currentProgress(storage, known.progress) : known.progress;
  const update = addFinishedRun(before, run);

  try {
    storage().setItem(PROGRESS_STORAGE_KEY, serialiseProgress(update.progress));
  } catch {
    // Blocked or full: the bones are still held until the page is closed.
    return { ...update, isStored: false };
  }

  return { ...update, isStored: true };
}
