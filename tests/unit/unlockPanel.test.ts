import { describe, expect, it } from 'vitest';
import { boughtNewsOf, toUnlockRows } from '../../src/app/unlockPanel';
import type { UnlockKind } from '../../src/app/unlocks';

/** The offers of the rows for these savings. */
function offers(bones: number, unlocked: UnlockKind[] = []) {
  return toUnlockRows({ bones, hasBeatenKing: true, unlocked }).map((row) => row.offer);
}

describe('toUnlockRows', () => {
  it('has a row for each thing sold, in order', () => {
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

describe('boughtNewsOf', () => {
  it('names what was bought', () => {
    expect(boughtNewsOf('lancer')).toBe('Lancer bought.');
  });
});
