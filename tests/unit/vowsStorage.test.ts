import { describe, expect, it } from 'vitest';
import {
  loadVows,
  parseVows,
  refreshVows,
  VOWS_STORAGE_KEY,
  saveVows,
  serialiseVows,
} from '../../src/app/vowsStorage';
import type { ChoiceStorage } from '../../src/app/loadoutStorage';

/** Storage that lives only as long as the test. */
function memoryStorage(items = new Map<string, string>()): ChoiceStorage {
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

/** What a browser does when it refuses. */
function refuse(): never {
  throw new Error('SecurityError');
}

describe('the stored vows', () => {
  it('are written with a version and read back in order', () => {
    const text = serialiseVows(['crownedInRage', 'restlessDead']);

    expect(VOWS_STORAGE_KEY).toBe('ossuary-run:vows');
    expect(text).toBe('{"version":1,"vows":["crownedInRage","restlessDead"]}');
    expect(parseVows(text)).toEqual(['crownedInRage', 'restlessDead']);
  });

  it.each([
    null,
    '',
    '{"version":1,',
    'null',
    '7',
    '[]',
    '{"vows":["restlessDead"]}',
    '{"version":0,"vows":["restlessDead"]}',
    '{"version":2,"vows":["restlessDead"]}',
    '{"version":1}',
    '{"version":1,"vows":"restlessDead"}',
  ])('are none when the stored text is %j', (text) => {
    expect(parseVows(text)).toEqual([]);
  });

  it('leave out names that are no vow', () => {
    const text = '{"version":1,"vows":["lancer","toString",7,null,"restlessDead","secondRelic"]}';

    expect(parseVows(text)).toEqual(['restlessDead']);
  });

  it('survive from one visit to the next', () => {
    const storage = memoryStorage();

    saveVows(() => storage, ['crownedInRage']);

    expect(loadVows(() => storage)).toEqual(['crownedInRage']);
  });

  it('do no harm when the browser blocks storage', () => {
    const throwing: ChoiceStorage = { getItem: refuse, setItem: refuse };

    for (const source of [refuse, () => throwing]) {
      expect(loadVows(source)).toEqual([]);
      expect(() => saveVows(source, ['crownedInRage'])).not.toThrow();
    }
  });

  it('take up what another tab stored, and stay as they are when there is nothing to read', () => {
    const storage = memoryStorage();
    expect(refreshVows(() => storage, ['crownedInRage'])).toEqual(['crownedInRage']);
    expect(refreshVows(refuse, ['crownedInRage'])).toEqual(['crownedInRage']);

    saveVows(() => storage, []);
    expect(refreshVows(() => storage, ['crownedInRage'])).toEqual([]);
  });
});
