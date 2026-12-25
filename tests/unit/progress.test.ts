import { describe, expect, it } from 'vitest';
import {
  addFinishedRun,
  MOST_BONES,
  MOST_BONES_BEFORE_FIRST_WIN,
  NO_PROGRESS,
} from '../../src/app/progress';

/** Progress of a player who has, or has not, beaten the King. */
function saved(bones: number, hasBeatenKing = false) {
  return { bones, hasBeatenKing };
}

describe('saving the bones of a finished run', () => {
  it('adds them, won or lost', () => {
    expect(addFinishedRun(NO_PROGRESS, { bones: 512, outcome: 'fell' })).toEqual({
      progress: saved(512),
      gathered: 512,
    });
    expect(addFinishedRun(saved(512, true), { bones: 8, outcome: 'won' }).progress).toEqual(
      saved(520, true),
    );
  });

  it('stops at the cap until the King has been beaten', () => {
    expect(MOST_BONES_BEFORE_FIRST_WIN).toBe(3000);
    expect(addFinishedRun(saved(2900), { bones: 512, outcome: 'fell' })).toEqual({
      progress: saved(3000),
      gathered: 512,
    });
    expect(addFinishedRun(saved(3000), { bones: 5, outcome: 'fell' }).progress.bones).toBe(3000);
  });

  it('puts no cap on the run that first beats the King, nor any after', () => {
    const win = addFinishedRun(saved(3000), { bones: 1900, outcome: 'won' });

    expect(win.progress).toEqual(saved(4900, true));
    expect(addFinishedRun(win.progress, { bones: 100, outcome: 'fell' }).progress.bones).toBe(5000);
  });

  it('never takes away savings above the cap', () => {
    expect(addFinishedRun(saved(4000), { bones: 100, outcome: 'fell' })).toEqual({
      progress: saved(4000),
      gathered: 100,
    });
  });

  it('stops at the most that can be stored', () => {
    const update = addFinishedRun(saved(MOST_BONES - 1, true), { bones: 50, outcome: 'won' });

    expect(update.progress.bones).toBe(MOST_BONES);
  });
});
