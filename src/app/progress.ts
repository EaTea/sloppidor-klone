/**
 * What is kept from run to run towards unlocks: the bones saved, whether the
 * King has ever been beaten, and what has been bought. Pure: progressStorage.ts
 * keeps it between visits, panelText.ts puts it into words, and src/main.ts
 * decides which runs give bones.
 */
import type { Outcome } from '../rules/game';
import { UNLOCKS, type UnlockKind } from './unlocks';

/** What has been kept so far. */
export interface Progress {
  bones: number;
  hasBeatenKing: boolean;
  /** What has been bought, each once. */
  unlocked: readonly UnlockKind[];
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
  /** True only if that run was the first win over the King, which opens the unlocks. */
  opensUnlocks: boolean;
}

/** Before any run has been finished. */
export const NO_PROGRESS: Progress = { bones: 0, hasBeatenKing: false, unlocked: [] };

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
    progress: { bones, hasBeatenKing, unlocked: previous.unlocked },
    gathered: run.bones,
    opensUnlocks: !previous.hasBeatenKing && run.outcome === 'won',
  };
}

/**
 * The progress after buying something with saved bones; null if it cannot be
 * bought: the King has not been beaten, it is owned already, or the bones are
 * too few. Called by progressStorage.ts, which re-reads what is saved first.
 */
export function buyUnlock(progress: Progress, kind: UnlockKind): Progress | null {
  const { price } = UNLOCKS[kind];
  if (!progress.hasBeatenKing || progress.unlocked.includes(kind) || progress.bones < price) {
    return null;
  }

  return { ...progress, bones: progress.bones - price, unlocked: [...progress.unlocked, kind] };
}
