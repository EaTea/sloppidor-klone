/**
 * What is kept from run to run towards unlocks: the bones saved, and whether the
 * King has ever been beaten. Pure: progressStorage.ts keeps it between visits,
 * panelText.ts puts it into words, and src/main.ts decides which runs give bones.
 */
import type { Outcome } from '../rules/game';

/** What has been kept so far. */
export interface Progress {
  bones: number;
  hasBeatenKing: boolean;
}

/** What a run that has ended brings. */
export interface FinishedRunBones {
  bones: number;
  outcome: Outcome;
}

/** The progress as it now stands, and what the last run did for it. */
export interface ProgressUpdate {
  progress: Progress;
  /** Bones the run gathered, of which a cap may have let fewer be saved. */
  gathered: number;
}

/** Before any run has been finished. */
export const NO_PROGRESS: Progress = { bones: 0, hasBeatenKing: false };

/**
 * The most that lost runs save until the King has been beaten once, so that a
 * string of them cannot buy most of what there will be to unlock at once.
 */
export const MOST_BONES_BEFORE_FIRST_WIN = 3000;

/** The most that can ever be saved; more than that in storage is damage. */
export const MOST_BONES = 1_000_000;

/**
 * Saves a finished run's bones. The run that first beats the King is not capped,
 * nor is any after it. Savings already above the cap are never taken away.
 */
export function addFinishedRun(previous: Progress, run: FinishedRunBones): ProgressUpdate {
  const hasBeatenKing = previous.hasBeatenKing || run.outcome === 'won';
  const cap = hasBeatenKing
    ? MOST_BONES
    : Math.max(previous.bones, MOST_BONES_BEFORE_FIRST_WIN);
  const bones = Math.min(previous.bones + run.bones, cap);

  return {
    progress: { bones, hasBeatenKing },
    gathered: run.bones,
  };
}
