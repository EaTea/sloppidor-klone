import { describe, expect, it } from 'vitest';
import {
  LOADOUT_STORAGE_KEY,
  loadLoadoutChoice,
  parseLoadoutChoice,
  saveLoadoutChoice,
  serialiseLoadoutChoice,
  type ChoiceStorage,
} from '../../src/app/loadoutStorage';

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

describe('the stored loadout choice', () => {
  it('is written with a version and read back', () => {
    expect(serialiseLoadoutChoice('butcher')).toBe('{"version":1,"loadout":"butcher"}');
    expect(parseLoadoutChoice(serialiseLoadoutChoice('butcher'))).toBe('butcher');
  });

  it.each([
    null,
    '',
    'butcher',
    '{"version":1,',
    'null',
    '7',
    '[]',
    '{"loadout":"butcher"}',
    '{"version":2,"loadout":"butcher"}',
    '{"version":1}',
    '{"version":1,"loadout":"necromancer"}',
    '{"version":1,"loadout":"toString"}',
  ])('is forgotten when the stored text is %j', (text) => {
    expect(parseLoadoutChoice(text)).toBeNull();
  });

  it('survives from one visit to the next', () => {
    const storage = memoryStorage();

    saveLoadoutChoice(() => storage, 'alchemist');

    expect(loadLoadoutChoice(() => storage)).toBe('alchemist');
  });

  it('is the Vigil when nothing, or nonsense, is stored', () => {
    expect(loadLoadoutChoice(() => memoryStorage())).toBe('vigil');
    const broken = memoryStorage(new Map([[LOADOUT_STORAGE_KEY, '{oops']]));
    expect(loadLoadoutChoice(() => broken)).toBe('vigil');
  });

  it('does no harm when the browser blocks storage', () => {
    const throwing: ChoiceStorage = { getItem: refuse, setItem: refuse };

    for (const source of [refuse, () => throwing]) {
      expect(loadLoadoutChoice(source)).toBe('vigil');
      expect(() => saveLoadoutChoice(source, 'butcher')).not.toThrow();
    }
  });
});
