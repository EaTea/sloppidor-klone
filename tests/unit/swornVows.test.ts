import { describe, expect, it } from 'vitest';
import { allowedVows, toggleSworn } from '../../src/app/swornVows';

describe('pressing a vow', () => {
  it('takes it, or puts it down if it is on, leaving the other as it was', () => {
    expect(toggleSworn([], 'restlessDead')).toEqual(['restlessDead']);
    expect(toggleSworn(['restlessDead'], 'crownedInRage')).toEqual([
      'restlessDead',
      'crownedInRage',
    ]);
    expect(toggleSworn(['restlessDead', 'crownedInRage'], 'restlessDead')).toEqual([
      'crownedInRage',
    ]);
  });
});

describe('what may really be on', () => {
  it('is only what is owned, each once', () => {
    expect(allowedVows(['restlessDead', 'crownedInRage'], ['crownedInRage'])).toEqual([
      'crownedInRage',
    ]);
    expect(allowedVows(['restlessDead', 'restlessDead'], ['restlessDead'])).toEqual([
      'restlessDead',
    ]);
    expect(allowedVows(['restlessDead'], [])).toEqual([]);
  });

  it('needs no slot, so both can be on', () => {
    const owned = ['restlessDead', 'crownedInRage'] as const;

    expect(allowedVows(['crownedInRage', 'restlessDead'], owned)).toEqual(owned);
  });
});
