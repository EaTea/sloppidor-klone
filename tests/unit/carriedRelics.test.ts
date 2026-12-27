import { describe, expect, it } from 'vitest';
import { allowedCarried, toggleCarried } from '../../src/app/carriedRelics';

describe('picking a relic', () => {
  it('carries it, or puts it down if it is carried', () => {
    expect(toggleCarried([], 'faintCall', 1)).toEqual(['faintCall']);
    expect(toggleCarried(['faintCall'], 'faintCall', 1)).toEqual([]);
    expect(toggleCarried(['faintCall', 'firstRites'], 'faintCall', 2)).toEqual(['firstRites']);
  });

  it('swaps the one relic when there is one slot', () => {
    expect(toggleCarried(['faintCall'], 'firstRites', 1)).toEqual(['firstRites']);
  });

  it('fills the second slot, then puts down the oldest', () => {
    const two = toggleCarried(['faintCall'], 'firstRites', 2);

    expect(two).toEqual(['faintCall', 'firstRites']);
    expect(toggleCarried(two, 'hollowBones', 2)).toEqual(['firstRites', 'hollowBones']);
  });
});

describe('what may really be carried', () => {
  it('is only what is owned', () => {
    expect(allowedCarried(['faintCall'], [])).toEqual([]);
    expect(allowedCarried(['faintCall', 'firstRites'], ['faintCall', 'secondRelic'])).toEqual([
      'faintCall',
    ]);
  });

  it('is the newest when more are stored than there are slots', () => {
    expect(allowedCarried(['faintCall', 'firstRites'], ['faintCall', 'firstRites'])).toEqual([
      'firstRites',
    ]);
  });

  it('is two with the second slot, without repeats', () => {
    const unlocked = ['faintCall', 'firstRites', 'secondRelic'] as const;

    expect(allowedCarried(['faintCall', 'firstRites'], unlocked)).toEqual([
      'faintCall',
      'firstRites',
    ]);
    expect(allowedCarried(['firstRites', 'faintCall', 'firstRites'], unlocked)).toEqual([
      'faintCall',
      'firstRites',
    ]);
  });
});
