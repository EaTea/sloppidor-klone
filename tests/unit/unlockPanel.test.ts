import { describe, expect, it } from 'vitest';
import { buyNewsOf, toUnlockRows } from '../../src/app/unlockPanel';
import type { UnlockKind } from '../../src/app/unlocks';

/** The offers of the rows for these savings. */
function offers(bones: number, unlocked: UnlockKind[] = []) {
  return toUnlockRows({ bones, hasBeatenKing: true, unlocked }).map((row) => row.offer);
}

describe('toUnlockRows', () => {
  // Relics and the second slot are sold, but the screen does not show them yet.
  it('has a row for each loadout sold, in order', () => {
    const rows = toUnlockRows({ bones: 0, hasBeatenKing: true, unlocked: [] });

    expect(rows.map((row) => [row.name, row.loadout])).toEqual([
      ['Lancer', 'lancer'],
      ['Stormcaller', 'stormcaller'],
    ]);
  });

  it('offers what can be afforded, naming it', () => {
    expect(offers(800)[0]).toEqual({
      isOwned: false,
      label: 'Buy for 800 bones',
      accessibleName: 'Buy Lancer for 800 bones',
      missing: '',
    });
  });

  it.each([
    [500, '300 more bones needed'],
    [799, '1 more bone needed'],
    [0, '800 more bones needed'],
  ])('with %i bones says how many are missing', (bones, missing) => {
    expect(offers(bones)[0]).toMatchObject({ isOwned: false, missing });
  });

  it('marks what is owned', () => {
    const [lancer, stormcaller] = offers(200, ['lancer']);

    expect(lancer).toEqual({ isOwned: true });
    expect(stormcaller).toMatchObject({ isOwned: false, missing: '600 more bones needed' });
  });
});

describe('buyNewsOf', () => {
  it('says what was bought, or that the bones had gone', () => {
    const progress = { bones: 200, hasBeatenKing: true, unlocked: ['lancer'] as const };

    expect(buyNewsOf('lancer', progress)).toBe('Lancer bought, and picked for your next run.');
    expect(buyNewsOf('stormcaller', progress)).toBe('Stormcaller not bought: only 200 bones left.');
  });
});
