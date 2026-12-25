/**
 * Keeps the best scores from one visit to the next, in the browser's local
 * storage. What is stored is its own type, with a version, apart from the
 * game's types (see bestScores.ts):
 *
 *   BestScores --serialise--> '{"version":1,"mostKills":1204,"fastestWinSeconds":null}'
 *              <----parse----
 *
 * As with the loadout choice (loadoutStorage.ts), storage may be empty, damaged,
 * old, full or blocked, and none of that may stop the game: whatever cannot be
 * read counts as no score, and a failed write is let go.
 */
import {
  mergeBestScores,
  NO_BEST_SCORES,
  updateBestScores,
  type BestScores,
  type BestScoresUpdate,
  type FinishedRun,
} from './bestScores';
import type { StorageSource } from './loadoutStorage';

/** The key; named for this game, since sites on one host share storage. */
export const BEST_SCORES_STORAGE_KEY = 'ossuary-run:best-scores';

const STORED_VERSION = 1;

/**
 * Far more than any run could reach. Anything past them is damage, which would
 * otherwise stretch the panel and could never be beaten.
 */
const MOST_PLAUSIBLE_KILLS = 100_000;
const LONGEST_PLAUSIBLE_WIN_SECONDS = 60 * 60;

/** The stored form of the best scores. */
interface StoredBestScores {
  version: typeof STORED_VERSION;
  mostKills: number | null;
  fastestWinSeconds: number | null;
}

/** The text to store for the best scores. */
export function serialiseBestScores(bests: BestScores): string {
  const stored: StoredBestScores = {
    version: STORED_VERSION,
    mostKills: bests.mostKills,
    fastestWinSeconds: bests.fastestWinSeconds,
  };

  return JSON.stringify(stored);
}

/** A stored number of kills, if it is one that a run could have had. */
function parseKills(value: unknown): number | null {
  const isPlausible =
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= MOST_PLAUSIBLE_KILLS;

  return isPlausible ? value : null;
}

/** A stored length of time, if it is one that a run could have had. */
function parseSeconds(value: unknown): number | null {
  const isPlausible =
    typeof value === 'number' && value > 0 && value <= LONGEST_PLAUSIBLE_WIN_SECONDS;

  return isPlausible ? value : null;
}

/**
 * The best scores in a stored text. There are none if it cannot be read or is of
 * another version; a damaged score is dropped without losing the other.
 */
export function parseBestScores(text: string | null): BestScores {
  if (text === null) {
    return NO_BEST_SCORES;
  }

  let stored: unknown;
  try {
    stored = JSON.parse(text);
  } catch {
    return NO_BEST_SCORES;
  }
  if (typeof stored !== 'object' || stored === null) {
    return NO_BEST_SCORES;
  }

  const fields = stored as Partial<Record<keyof StoredBestScores, unknown>>;
  if (fields.version !== STORED_VERSION) {
    return NO_BEST_SCORES;
  }

  return {
    mostKills: parseKills(fields.mostKills),
    fastestWinSeconds: parseSeconds(fields.fastestWinSeconds),
  };
}

/** The remembered bests. Called by src/main.ts as it starts. */
export function loadBestScores(storage: StorageSource): BestScores {
  try {
    return parseBestScores(storage().getItem(BEST_SCORES_STORAGE_KEY));
  } catch {
    return NO_BEST_SCORES;
  }
}

/**
 * Counts a finished run and remembers the result, if the browser allows. Called
 * by src/main.ts when a run that counts ends.
 *
 * Storage is read again just before it is written, so that a better score from
 * another open tab is neither overwritten nor announced as beaten when it was
 * not. `known` is what this page holds, which is all there is if storage fails.
 */
export function recordFinishedRun(
  storage: StorageSource,
  known: BestScores,
  run: FinishedRun,
): BestScoresUpdate {
  const update = updateBestScores(mergeBestScores(known, loadBestScores(storage)), run);

  try {
    storage().setItem(BEST_SCORES_STORAGE_KEY, serialiseBestScores(update.bests));
  } catch {
    // Blocked or full: the scores still hold until the page is closed.
  }

  return update;
}
