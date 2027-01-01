import { describe, expect, it } from 'vitest';
import { NO_CHOICES } from '../../src/app/runChoices';
import {
  buyNewsOf,
  carryLineOf,
  carryNewsOf,
  toUnlockRows,
  vowNewsOf,
} from '../../src/app/unlockPanel';
import type { UnlockKind } from '../../src/app/unlocks';

/** The offers of the rows for these savings. */
function offers(bones: number, unlocked: UnlockKind[] = []) {
  return toUnlockRows({ bones, hasBeatenKing: true, unlocked }, NO_CHOICES).map((row) => row.offer);
}

describe('toUnlockRows', () => {
  it('has a row for everything sold, in order', () => {
    const rows = toUnlockRows({ bones: 0, hasBeatenKing: true, unlocked: [] }, NO_CHOICES);

    expect(rows.map((row) => [row.sort, row.name])).toEqual([
      ['Loadout', 'Lancer'],
      ['Loadout', 'Stormcaller'],
      ['Weapon', 'Grave sickle'],
      ['Weapon', 'Funeral bell'],
      ['Weapon', 'Bone sling'],
      ['Relic', 'Cracked shields'],
      ['Relic', 'Hollow bones'],
      ['Relic', 'Faint call'],
      ['Relic', 'First rites'],
      ['Relic', 'Second breath'],
      ['Relic', 'Thin veil'],
      ['Slot', 'Second relic'],
      ['Vow', 'Restless dead'],
      ['Vow', 'Crowned in rage'],
    ]);
  });

  it('gives a relic its effect, and says whether it is carried', () => {
    const progress = { bones: 0, hasBeatenKing: true, unlocked: ['hollowBones'] as const };
    const rows = toUnlockRows(progress, { ...NO_CHOICES, relics: ['hollowBones'] });

    expect(rows.find((row) => row.kind === 'hollowBones')).toMatchObject({
      effect: 'Splitters are frail and leave one splitling',
      isCarried: true,
      offer: { isOwned: true },
    });
    expect(rows.find((row) => row.kind === 'faintCall')).toMatchObject({ isCarried: false });
  });

  it('sells the Thin veil as a relic', () => {
    const progress = { bones: 2000, hasBeatenKing: true, unlocked: [] };
    const rows = toUnlockRows(progress, NO_CHOICES);

    expect(rows.find((row) => row.kind === 'thinVeil')).toMatchObject({
      sort: 'Relic',
      effect: 'Shots fly on through gates, much weaker',
      offer: { isOwned: false, label: 'Buy for 2,000 bones', missing: '' },
    });
  });

  it('gives a vow its effect, and says whether it is taken', () => {
    const progress = { bones: 0, hasBeatenKing: true, unlocked: ['restlessDead'] as const };
    const rows = toUnlockRows(progress, { ...NO_CHOICES, vows: ['restlessDead'] });

    expect(rows.find((row) => row.kind === 'restlessDead')).toMatchObject({
      sort: 'Vow',
      effect: 'Grunts weave, faster and hardier',
      isTaken: true,
      offer: { isOwned: true },
    });
    expect(rows.find((row) => row.kind === 'crownedInRage')).toMatchObject({
      isTaken: false,
      offer: { isOwned: false, label: 'Buy for 1,500 bones' },
    });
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

  it('gives a weapon the loadout that comes with it, and its price', () => {
    const rows = toUnlockRows({ bones: 2000, hasBeatenKing: true, unlocked: [] }, NO_CHOICES);

    expect(rows.find((row) => row.kind === 'graveSickle')).toMatchObject({
      sort: 'Weapon',
      loadout: 'reaper',
      offer: {
        isOwned: false,
        label: 'Buy for 2,000 bones',
        accessibleName: 'Buy Grave sickle for 2,000 bones',
        missing: '',
      },
    });
  });

  it('sells the Funeral bell with the Sexton', () => {
    const rows = toUnlockRows({ bones: 2000, hasBeatenKing: true, unlocked: [] }, NO_CHOICES);

    expect(rows.find((row) => row.kind === 'funeralBell')).toMatchObject({
      sort: 'Weapon',
      loadout: 'sexton',
      offer: {
        accessibleName: 'Buy Funeral bell for 2,500 bones',
        missing: '500 more bones needed',
      },
    });
  });

  it('sells the Bone sling with the Jester', () => {
    const rows = toUnlockRows({ bones: 1500, hasBeatenKing: true, unlocked: [] }, NO_CHOICES);

    expect(rows.find((row) => row.kind === 'boneSling')).toMatchObject({
      sort: 'Weapon',
      loadout: 'jester',
      offer: {
        accessibleName: 'Buy Bone sling for 2,000 bones',
        missing: '500 more bones needed',
      },
    });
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

  it('says that a bought relic is carried, and what made room for it', () => {
    const progress = {
      bones: 0,
      hasBeatenKing: true,
      unlocked: ['faintCall', 'hollowBones', 'secondRelic'] as const,
    };

    expect(buyNewsOf('hollowBones', progress, [], ['hollowBones'])).toBe(
      'Hollow bones bought and carried.',
    );
    expect(buyNewsOf('hollowBones', progress, ['faintCall'], ['hollowBones'])).toBe(
      'Hollow bones bought and carried. Faint call put down.',
    );
    expect(buyNewsOf('secondRelic', progress)).toBe(
      'Second relic bought. You can now carry two relics.',
    );
    expect(buyNewsOf('secondBreath', progress)).toBe('Second breath not bought: only 0 bones left.');
  });
});

describe('the news of a weapon', () => {
  it('says the Reaper is picked, or that the bones had gone', () => {
    const progress = { bones: 5, hasBeatenKing: true, unlocked: ['graveSickle'] as const };

    expect(buyNewsOf('graveSickle', progress)).toBe(
      'Grave sickle bought. The Reaper is picked for your next run.',
    );
    expect(buyNewsOf('graveSickle', { ...progress, unlocked: [] })).toBe(
      'Grave sickle not bought: only 5 bones left.',
    );
  });
});

describe('the news of the Funeral bell', () => {
  it('says the Sexton is picked', () => {
    const progress = { bones: 0, hasBeatenKing: true, unlocked: ['funeralBell'] as const };

    expect(buyNewsOf('funeralBell', progress)).toBe(
      'Funeral bell bought. The Sexton is picked for your next run.',
    );
  });
});

describe('the news of the Bone sling', () => {
  it('says the Jester is picked', () => {
    const progress = { bones: 0, hasBeatenKing: true, unlocked: ['boneSling'] as const };

    expect(buyNewsOf('boneSling', progress)).toBe(
      'Bone sling bought. The Jester is picked for your next run.',
    );
  });
});

describe('carryNewsOf', () => {
  it('says what was picked up and what was put down', () => {
    expect(carryNewsOf('hollowBones', [], ['hollowBones'])).toBe('Hollow bones carried.');
    expect(carryNewsOf('hollowBones', ['faintCall'], ['hollowBones'])).toBe(
      'Hollow bones carried. Faint call put down.',
    );
    expect(carryNewsOf('hollowBones', ['hollowBones'], [])).toBe('Hollow bones put down.');
  });
});

describe('the news of vows', () => {
  it('says a vow was bought and taken, or that the bones had gone', () => {
    const progress = { bones: 200, hasBeatenKing: true, unlocked: ['restlessDead'] as const };

    expect(buyNewsOf('restlessDead', progress)).toBe('Restless dead bought and taken.');
    expect(buyNewsOf('crownedInRage', progress)).toBe(
      'Crowned in rage not bought: only 200 bones left.',
    );
  });

  it('says that a vow was taken or put down', () => {
    expect(vowNewsOf('restlessDead', true)).toBe('Restless dead taken.');
    expect(vowNewsOf('restlessDead', false)).toBe('Restless dead put down.');
  });
});

describe('carryLineOf', () => {
  it('counts the slots', () => {
    const progress = { bones: 0, hasBeatenKing: true, unlocked: [] };

    expect(carryLineOf(progress)).toBe('Carry one into each run.');
    expect(carryLineOf({ ...progress, unlocked: ['secondRelic'] })).toBe(
      'Carry two into each run.',
    );
  });
});
