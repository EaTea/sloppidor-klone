/**
 * The best results across runs, and how a finished run changes them. Pure:
 * bestScoresStorage.ts keeps them between visits, panelText.ts puts them into
 * words, and src/main.ts decides which runs count.
 */
import type { Outcome } from '../rules/game';

/** The best results so far; each is null while there is none. */
export interface BestScores {
  /** The most demons killed in one run. */
  mostKills: number | null;
  /** The shortest time a run was won in, in whole seconds. */
  fastestWinSeconds: number | null;
}

/** What a run that has ended is judged by. */
export interface FinishedRun {
  kills: number;
  /** How long it lasted. */
  seconds: number;
  outcome: Outcome;
}

/** The bests as they now stand, and which of them are news. */
export interface BestScoresUpdate {
  bests: BestScores;
  newMostKills: boolean;
  newFastestWin: boolean;
}

/** Before any run has been finished. */
export const NO_BEST_SCORES: BestScores = { mostKills: null, fastestWinSeconds: null };

/** The one of two results that `pick` prefers, where either may be missing. */
function betterOf(
  first: number | null,
  second: number | null,
  pick: (first: number, second: number) => number,
): number | null {
  if (first === null || second === null) {
    return first ?? second;
  }

  return pick(first, second);
}

/**
 * The better of each result from two records. bestScoresStorage.ts joins what
 * this page knows with what is stored, which another tab may have improved.
 */
export function mergeBestScores(first: BestScores, second: BestScores): BestScores {
  return {
    mostKills: betterOf(first.mostKills, second.mostKills, Math.max),
    fastestWinSeconds: betterOf(first.fastestWinSeconds, second.fastestWinSeconds, Math.min),
  };
}

/**
 * Counts a finished run towards the bests. Equalling a best does not beat it.
 *
 * The first run ever sets the most kills without calling it news, since there
 * was nothing to beat; a first win is news, being worth marking.
 */
export function updateBestScores(previous: BestScores, run: FinishedRun): BestScoresUpdate {
  // Whole seconds, as shown: a "new" time must read differently from the old.
  const winSeconds = run.outcome === 'won' ? Math.floor(run.seconds) : null;

  return {
    bests: mergeBestScores(previous, { mostKills: run.kills, fastestWinSeconds: winSeconds }),
    newMostKills: previous.mostKills !== null && run.kills > previous.mostKills,
    newFastestWin:
      winSeconds !== null &&
      (previous.fastestWinSeconds === null || winSeconds < previous.fastestWinSeconds),
  };
}
