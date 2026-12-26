import { describe, expect, it } from 'vitest';
import { isUnlockKind, openLoadouts, UNLOCKS } from '../../src/app/unlocks';
import { FREE_LOADOUTS, LOADOUTS } from '../../src/rules/loadouts';

describe('what bones can buy', () => {
  it('is two loadouts at 800 bones, named as the loadouts are', () => {
    expect(Object.keys(UNLOCKS)).toEqual(['lancer', 'stormcaller']);
    for (const unlock of Object.values(UNLOCKS)) {
      expect(unlock).toMatchObject({
        name: LOADOUTS[unlock.loadout].name,
        sort: 'Loadout',
        price: 800,
      });
    }
  });

  it.each(['toString', 'vigil', '', 7, null])('does not include %j', (name) => {
    expect(isUnlockKind(name)).toBe(false);
  });

  it('knows its own names', () => {
    expect(isUnlockKind('lancer')).toBe(true);
  });
});

describe('the open loadouts', () => {
  it('are the free ones until something is bought', () => {
    expect(openLoadouts([])).toEqual(FREE_LOADOUTS);
  });

  it('include those bought, in the order of the loadouts', () => {
    expect(openLoadouts(['stormcaller', 'lancer'])).toEqual(Object.keys(LOADOUTS));
    expect(openLoadouts(['stormcaller'])).toEqual([...FREE_LOADOUTS, 'stormcaller']);
  });
});
