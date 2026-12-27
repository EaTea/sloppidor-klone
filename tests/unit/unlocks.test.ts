import { describe, expect, it } from 'vitest';
import {
  isUnlockKind,
  openLoadouts,
  ownedRelics,
  relicSlots,
  UNLOCKS,
} from '../../src/app/unlocks';
import { FREE_LOADOUTS, LOADOUTS } from '../../src/rules/loadouts';
import { RELICS } from '../../src/rules/relics';

describe('what bones can buy', () => {
  it('is loadouts, relics and a slot, in this order and at these prices', () => {
    expect(Object.entries(UNLOCKS).map(([kind, { sort, price }]) => [kind, sort, price])).toEqual([
      ['lancer', 'Loadout', 800],
      ['stormcaller', 'Loadout', 800],
      ['crackedShields', 'Relic', 1200],
      ['hollowBones', 'Relic', 1200],
      ['faintCall', 'Relic', 1500],
      ['firstRites', 'Relic', 1500],
      ['secondBreath', 'Relic', 2500],
      ['secondRelic', 'Slot', 3000],
    ]);
  });

  it('names each as the thing it opens is named', () => {
    for (const [kind, unlock] of Object.entries(UNLOCKS)) {
      if (unlock.sort === 'Loadout') {
        expect(unlock.name).toBe(LOADOUTS[unlock.loadout].name);
      } else if (unlock.sort === 'Relic') {
        expect(unlock.relic).toBe(kind);
        expect(unlock.name).toBe(RELICS[unlock.relic].name);
      } else {
        expect(unlock.name).toBe('Second relic');
      }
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

  it('are not added to by relics or the slot', () => {
    expect(openLoadouts(['hollowBones', 'secondRelic'])).toEqual(FREE_LOADOUTS);
  });
});

describe('the relics bought', () => {
  it('are none at first, and then those bought, in the order they are sold', () => {
    expect(ownedRelics([])).toEqual([]);
    expect(ownedRelics(['secondBreath', 'lancer', 'secondRelic', 'hollowBones'])).toEqual([
      'hollowBones',
      'secondBreath',
    ]);
  });

  it('have one slot, or two once the second is bought', () => {
    expect(relicSlots([])).toBe(1);
    expect(relicSlots(['hollowBones'])).toBe(1);
    expect(relicSlots(['secondRelic'])).toBe(2);
  });
});
