/**
 * Keeps the progress towards unlocks from one visit to the next, in the
 * browser's local storage. What is stored is its own type, with a version, apart
 * from the game's types (see progress.ts):
 *
 *   Progress --serialise--> '{"version":1,"bones":123,"hasBeatenKing":false,"unlocked":[]}'
 *            <----parse----
 *
 * As with best scores (bestScoresStorage.ts), storage may be empty, damaged,
 * old, full or blocked, and none of that may stop the game.
 *
 * Bones are spent, so two records are never merged by taking the larger amount:
 * storage is read again before each write, and what this page has gathered or
 * spent but could not store is applied to what is found there.
 *
 *   stored --+ unsaved bones and unlocks--> current --run or purchase--> write
 *                                                                         |
 *                              refused: the difference stays unsaved <----+
 */
import { loadBestScores } from './bestScoresStorage';
import type { StorageSource } from './loadoutStorage';
import {
  addFinishedRun,
  buyUnlock,
  MOST_BONES,
  NO_PROGRESS,
  type FinishedRunBones,
  type Progress,
  type ProgressUpdate,
} from './progress';
import { isUnlockKind, UNLOCKS, type UnlockKind } from './unlocks';

/** The key; named for this game, since sites on one host share storage. */
export const PROGRESS_STORAGE_KEY = 'ossuary-run:progress';

const STORED_VERSION = 1;

/** The stored form of the progress. */
interface StoredProgress {
  version: typeof STORED_VERSION;
  bones: number;
  hasBeatenKing: boolean;
  /** Names of what was bought. May hold names that only a newer game knows. */
  unlocked: string[];
}

/** What the page holds: the progress, the last run's part in it, and what is unsaved. */
export interface ProgressRecord extends ProgressUpdate {
  /**
   * The change to the saved bones that is counted in `progress` but that no
   * write has yet put in storage, because the browser refused: bones gathered
   * less bones spent, so it is negative if more was spent. It is added to what
   * is stored when the browser next allows.
   */
  unsavedBones: number;
  /**
   * What was bought, and paid for in `unsavedBones`, but is not yet stored. Kept
   * so that if another tab stores the same purchase, it is not paid for twice.
   */
  unsavedUnlocks: readonly UnlockKind[];
}

/** The part of a record that says what the page knows and has not stored. */
type Held = Pick<ProgressRecord, 'progress' | 'unsavedBones' | 'unsavedUnlocks'>;

/** The given kinds without repeats, in the order things are sold. */
function inShopOrder(kinds: readonly UnlockKind[]): UnlockKind[] {
  return (Object.keys(UNLOCKS) as UnlockKind[]).filter((kind) => kinds.includes(kind));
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
    unlocked: [...progress.unlocked],
  };
  const before = parseFields(replaced);
  if (before?.['version'] !== STORED_VERSION) {
    return JSON.stringify(stored);
  }

  // Names a newer game sold are unknown here, and must survive the write.
  const unknownNames = namesIn(before['unlocked']).filter((name) => !isUnlockKind(name));
  stored.unlocked.push(...new Set(unknownNames));

  return JSON.stringify({ ...before, ...stored });
}

/** The strings in a stored list; none if it is not a list. */
function namesIn(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((name): name is string => typeof name === 'string')
    : [];
}

/**
 * The progress in a stored text; null if there is none, it cannot be read or it
 * is of another version. A damaged field counts as none, keeping the others.
 * Names in `unlocked` that this game does not sell are left out.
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
    unlocked: inShopOrder(namesIn(fields['unlocked']).filter(isUnlockKind)),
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
 * The progress as it stands: what is stored, with what this page could not
 * store applied to it; or what the page knows, if nothing can be read. A beaten
 * King stays beaten, and a thing bought stays bought, whoever says so. A
 * remembered fastest win says the King was beaten too, for players who won
 * before bones were kept.
 *
 * Returned as a record's `Held` part: an unsaved purchase that storage turns out
 * to have already (another tab made it) is refunded and no longer unsaved.
 */
function currentProgress(storage: StorageSource, known: Held): Held {
  const stored = readProgress(storage);
  const hasRememberedWin = loadBestScores(storage).fastestWinSeconds !== null;
  const hasBeatenKing =
    known.progress.hasBeatenKing || stored?.hasBeatenKing === true || hasRememberedWin;

  if (!stored) {
    return { ...known, progress: { ...known.progress, hasBeatenKing } };
  }

  const boughtElsewhere = known.unsavedUnlocks.filter((kind) => stored.unlocked.includes(kind));
  const refund = boughtElsewhere.reduce((sum, kind) => sum + UNLOCKS[kind].price, 0);
  // Never below nothing: two tabs may have spent the same bones on different things.
  const bones = Math.max(0, stored.bones + known.unsavedBones + refund);

  return {
    progress: {
      bones,
      hasBeatenKing,
      unlocked: inShopOrder([...stored.unlocked, ...known.progress.unlocked]),
    },
    unsavedBones: bones - stored.bones,
    unsavedUnlocks: known.unsavedUnlocks.filter((kind) => !boughtElsewhere.includes(kind)),
  };
}

/**
 * Stores what a run or a purchase made of the current progress, and returns
 * what the page must still hold: nothing if the write worked, else the unsaved
 * amounts grown by this change.
 */
function store(storage: StorageSource, before: Held, after: Progress): Held {
  if (writeProgress(storage, after)) {
    return { progress: after, unsavedBones: 0, unsavedUnlocks: [] };
  }

  const newUnlocks = after.unlocked.filter((kind) => !before.progress.unlocked.includes(kind));

  return {
    progress: after,
    unsavedBones: before.unsavedBones + after.bones - before.progress.bones,
    unsavedUnlocks: [...before.unsavedUnlocks, ...newUnlocks],
  };
}

/** The remembered progress. Called by src/main.ts as it starts. */
export function loadProgress(storage: StorageSource): ProgressRecord {
  const nothing: Held = { progress: NO_PROGRESS, unsavedBones: 0, unsavedUnlocks: [] };

  return { ...currentProgress(storage, nothing), gathered: 0, extraForVows: 0, opensUnlocks: false };
}

/**
 * Reads storage again, so that what other tabs saved or spent is shown. For the
 * unlock screen as it opens. What the last run did (`gathered`, `extraForVows`,
 * `opensUnlocks`) is kept.
 */
export function refreshProgress(storage: StorageSource, known: ProgressRecord): ProgressRecord {
  return { ...known, ...currentProgress(storage, known) };
}

/**
 * Buys something, if it can still be bought going by what is stored now, and
 * saves the purchase if the browser allows; one it refuses is held by the page.
 * Returns the record as it now stands, only refreshed if nothing was bought.
 */
export function buyWithBones(
  storage: StorageSource,
  known: ProgressRecord,
  kind: UnlockKind,
): ProgressRecord {
  const before = currentProgress(storage, known);
  const bought = buyUnlock(before.progress, kind);

  return { ...known, ...(bought ? store(storage, before, bought) : before) };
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
  // Not from the remembered fastest win: src/main.ts has by now counted this very
  // run towards it, which would hide that this is the first win. A player who won
  // before has that already in `known`, from loadProgress.
  const hadBeatenKing = known.progress.hasBeatenKing || readProgress(storage)?.hasBeatenKing;
  const before = currentProgress(storage, known);
  const { progress, gathered, extraForVows } = addFinishedRun(before.progress, run);

  return {
    ...store(storage, before, progress),
    gathered,
    extraForVows,
    opensUnlocks: !hadBeatenKing && run.outcome === 'won',
  };
}
