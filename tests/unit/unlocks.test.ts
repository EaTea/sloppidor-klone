import { describe, expect, it } from 'vitest';
import {
  isUnlockKind,
  openLoadouts,
  ownedRelics,
  ownedVows,
  ownedWeapons,
  relicSlots,
  UNLOCKS,
} from '../../src/app/unlocks';
import { FREE_LOADOUTS, LOADOUTS } from '../../src/rules/loadouts';
import { RELICS } from '../../src/rules/relics';
import { VOWS } from '../../src/rules/vows';
import { WEAPONS } from '../../src/rules/weapons';

describe('what bones can buy', () => {
  it('is loadouts, weapons, relics, a slot and vows, in this order and at these prices', () => {
    expect(Object.entries(UNLOCKS).map(([kind, { sort, price }]) => [kind, sort, price])).toEqual([
      ['lancer', 'Loadout', 800],
      ['stormcaller', 'Loadout', 800],
      ['graveSickle', 'Weapon', 2000],
      ['funeralBell', 'Weapon', 2500],
      ['boneSling', 'Weapon', 2000],
      ['crackedShields', 'Relic', 1200],
      ['hollowBones', 'Relic', 1200],
      ['faintCall', 'Relic', 1500],
      ['firstRites', 'Relic', 1500],
      ['secondBreath', 'Relic', 2500],
      ['thinVeil', 'Relic', 1500],
      ['secondRelic', 'Slot', 3000],
      ['restlessDead', 'Vow', 1000],
      ['crownedInRage', 'Vow', 1500],
    ]);
  });

  it('names each as the thing it opens is named', () => {
    for (const [kind, unlock] of Object.entries(UNLOCKS)) {
      if (unlock.sort === 'Loadout') {
        expect(unlock.name).toBe(LOADOUTS[unlock.loadout].name);
      } else if (unlock.sort === 'Weapon') {
        expect(unlock.weapon).toBe(kind);
        expect(unlock.name).toBe(WEAPONS[unlock.weapon].name);
        expect(LOADOUTS[unlock.loadout].weapon).toBe(unlock.weapon);
      } else if (unlock.sort === 'Relic') {
        expect(unlock.relic).toBe(kind);
        expect(unlock.name).toBe(RELICS[unlock.relic].name);
      } else if (unlock.sort === 'Vow') {
        expect(unlock.vow).toBe(kind);
        expect(unlock.name).toBe(VOWS[unlock.vow].name);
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
    // The Reaper comes with the sickle, so buying both loadouts leaves it shut.
    expect(openLoadouts(['stormcaller', 'lancer'])).toEqual([
      ...FREE_LOADOUTS,
      'lancer',
      'stormcaller',
    ]);
    expect(openLoadouts(['stormcaller'])).toEqual([...FREE_LOADOUTS, 'stormcaller']);
  });

  it('include the Reaper once the Grave sickle is bought', () => {
    expect(openLoadouts(['graveSickle', 'lancer'])).toEqual([...FREE_LOADOUTS, 'lancer', 'reaper']);
  });

  it('include the Sexton once the Funeral bell is bought, after the Reaper', () => {
    expect(openLoadouts(['funeralBell'])).toEqual([...FREE_LOADOUTS, 'sexton']);
    expect(openLoadouts(['funeralBell', 'graveSickle'])).toEqual([
      ...FREE_LOADOUTS,
      'reaper',
      'sexton',
    ]);
  });

  it('include the Jester once the Bone sling is bought, after the Sexton', () => {
    expect(openLoadouts(['boneSling'])).toEqual([...FREE_LOADOUTS, 'jester']);
    expect(openLoadouts(['boneSling', 'funeralBell'])).toEqual([
      ...FREE_LOADOUTS,
      'sexton',
      'jester',
    ]);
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

describe('the weapons bought', () => {
  it('are none at first, and then those bought', () => {
    expect(ownedWeapons([])).toEqual([]);
    expect(ownedWeapons(['lancer', 'hollowBones'])).toEqual([]);
    expect(ownedWeapons(['hollowBones', 'graveSickle'])).toEqual(['graveSickle']);
    // In the order they are sold, not bought, as a gate picks by place.
    expect(ownedWeapons(['funeralBell', 'graveSickle'])).toEqual(['graveSickle', 'funeralBell']);
    expect(ownedWeapons(['boneSling', 'funeralBell'])).toEqual(['funeralBell', 'boneSling']);
  });
});

describe('the vows bought', () => {
  it('are none at first, and then those bought, in the order they are sold', () => {
    expect(ownedVows([])).toEqual([]);
    expect(ownedVows(['crownedInRage', 'hollowBones', 'restlessDead'])).toEqual([
      'restlessDead',
      'crownedInRage',
    ]);
  });

  it('take no relic slot and open no loadout', () => {
    expect(relicSlots(['restlessDead', 'crownedInRage'])).toBe(1);
    expect(openLoadouts(['restlessDead'])).toEqual(FREE_LOADOUTS);
  });
});
