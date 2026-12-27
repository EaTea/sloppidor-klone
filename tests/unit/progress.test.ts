import { describe, expect, it } from 'vitest';
import {
  addFinishedRun,
  buyUnlock,
  MOST_BONES,
  MOST_BONES_BEFORE_FIRST_WIN,
  NO_PROGRESS,
} from '../../src/app/progress';
import type { UnlockKind } from '../../src/app/unlocks';

/** Progress of a player who has, or has not, beaten the King. */
function saved(bones: number, hasBeatenKing = false, unlocked: UnlockKind[] = []) {
  return { bones, hasBeatenKing, unlocked };
}

describe('saving the bones of a finished run', () => {
  it('adds them, won or lost', () => {
    expect(addFinishedRun(NO_PROGRESS, { bones: 512, outcome: 'fell' })).toEqual({
      progress: saved(512),
      gathered: 512,
      extraForVows: 0,
      opensUnlocks: false,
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
      extraForVows: 0,
      opensUnlocks: false,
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
      extraForVows: 0,
      opensUnlocks: false,
    });
  });

  it('stops at the most that can be stored', () => {
    const update = addFinishedRun(saved(MOST_BONES - 1, true), { bones: 50, outcome: 'won' });

    expect(update.progress.bones).toBe(MOST_BONES);
  });
});

describe('what a run means for the unlocks', () => {
  it('opens them only on the first win over the King', () => {
    const first = addFinishedRun(saved(0), { bones: 1, outcome: 'won' });

    expect(first.opensUnlocks).toBe(true);
    expect(addFinishedRun(first.progress, { bones: 1, outcome: 'won' }).opensUnlocks).toBe(false);
    expect(addFinishedRun(saved(0), { bones: 1, outcome: 'fell' }).opensUnlocks).toBe(false);
  });

  it('keeps what was bought', () => {
    const owned = saved(10, true, ['lancer']);

    expect(addFinishedRun(owned, { bones: 5, outcome: 'fell' }).progress.unlocked).toEqual([
      'lancer',
    ]);
  });
});

describe('buying with bones', () => {
  it('takes the price and adds the purchase', () => {
    expect(buyUnlock(saved(900, true, ['stormcaller']), 'lancer')).toEqual(
      saved(100, true, ['stormcaller', 'lancer']),
    );
    expect(buyUnlock(saved(800, true), 'lancer')?.bones).toBe(0);
  });

  it.each([
    ['the King has not been beaten', saved(3000)],
    ['it is owned already', saved(3000, true, ['lancer'])],
    ['the bones are too few', saved(799, true)],
  ])('is refused when %s', (_reason, progress) => {
    expect(buyUnlock(progress, 'lancer')).toBeNull();
  });
});

describe('a run under vows', () => {
  const beatenBefore = { bones: 100, hasBeatenKing: true, unlocked: [] };

  it('saves a quarter more for each, rounded down, and says how much that was', () => {
    const update = addFinishedRun(beatenBefore, { bones: 1901, outcome: 'fell', vowCount: 1 });

    expect(update).toMatchObject({ gathered: 1901, extraForVows: 475 });
    expect(update.progress.bones).toBe(2476);
    expect(
      addFinishedRun(beatenBefore, { bones: 1000, outcome: 'fell', vowCount: 2 }).progress.bones,
    ).toBe(1600);
  });

  it('adds nothing without a vow', () => {
    expect(addFinishedRun(beatenBefore, { bones: 50, outcome: 'fell' }).extraForVows).toBe(0);
  });

  it('is still held to the cap before the first win', () => {
    const unbeaten = { bones: 2000, hasBeatenKing: false, unlocked: [] };
    const update = addFinishedRun(unbeaten, { bones: 900, outcome: 'fell', vowCount: 2 });

    expect(update.progress.bones).toBe(MOST_BONES_BEFORE_FIRST_WIN);
    expect(update.extraForVows).toBe(450);
  });
});
