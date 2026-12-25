import { describe, expect, it } from 'vitest';
import {
  mergeBestScores,
  NO_BEST_SCORES,
  updateBestScores,
  type BestScores,
} from '../../src/app/bestScores';

const BESTS: BestScores = { mostKills: 100, fastestWinSeconds: 320 };

describe('updateBestScores', () => {
  it('sets the most kills on the first run without calling it news', () => {
    expect(updateBestScores(NO_BEST_SCORES, { kills: 30, seconds: 90, outcome: 'fell' })).toEqual({
      bests: { mostKills: 30, fastestWinSeconds: null },
      newMostKills: false,
      newFastestWin: false,
    });
  });

  it('marks a first win, in whole seconds', () => {
    expect(updateBestScores(NO_BEST_SCORES, { kills: 500, seconds: 312.9, outcome: 'won' })).toEqual(
      {
        bests: { mostKills: 500, fastestWinSeconds: 312 },
        newMostKills: false,
        newFastestWin: true,
      },
    );
  });

  it('marks more kills and a faster win', () => {
    expect(updateBestScores(BESTS, { kills: 101, seconds: 319, outcome: 'won' })).toEqual({
      bests: { mostKills: 101, fastestWinSeconds: 319 },
      newMostKills: true,
      newFastestWin: true,
    });
  });

  it('does not count equalling a best as beating it', () => {
    expect(updateBestScores(BESTS, { kills: 100, seconds: 320.8, outcome: 'won' })).toEqual({
      bests: BESTS,
      newMostKills: false,
      newFastestWin: false,
    });
  });

  it('keeps the bests after a worse run, and takes no time from a lost one', () => {
    expect(updateBestScores(BESTS, { kills: 10, seconds: 40, outcome: 'fell' })).toEqual({
      bests: BESTS,
      newMostKills: false,
      newFastestWin: false,
    });
  });
});

describe('mergeBestScores', () => {
  it('takes the better of each, and whichever there is', () => {
    expect(mergeBestScores(BESTS, { mostKills: 150, fastestWinSeconds: 400 })).toEqual({
      mostKills: 150,
      fastestWinSeconds: 320,
    });
    expect(mergeBestScores(NO_BEST_SCORES, BESTS)).toEqual(BESTS);
    expect(mergeBestScores(BESTS, NO_BEST_SCORES)).toEqual(BESTS);
  });
});
