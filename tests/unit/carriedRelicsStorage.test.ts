import { describe, expect, it } from 'vitest';
import {
  loadCarriedRelics,
  parseCarriedRelics,
  refreshCarriedRelics,
  RELICS_STORAGE_KEY,
  saveCarriedRelics,
  serialiseCarriedRelics,
} from '../../src/app/carriedRelicsStorage';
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

describe('the stored carried relics', () => {
  it('are written with a version and read back in order', () => {
    const text = serialiseCarriedRelics(['secondBreath', 'hollowBones']);

    expect(RELICS_STORAGE_KEY).toBe('ossuary-run:relics');
    expect(text).toBe('{"version":1,"relics":["secondBreath","hollowBones"]}');
    expect(parseCarriedRelics(text)).toEqual(['secondBreath', 'hollowBones']);
  });

  it.each([
    null,
    '',
    '{"version":1,',
    'null',
    '7',
    '[]',
    '{"relics":["hollowBones"]}',
    '{"version":0,"relics":["hollowBones"]}',
    '{"version":2,"relics":["hollowBones"]}',
    '{"version":1}',
    '{"version":1,"relics":"hollowBones"}',
  ])('are none when the stored text is %j', (text) => {
    expect(parseCarriedRelics(text)).toEqual([]);
  });

  it('leave out names that are no relic', () => {
    const text = '{"version":1,"relics":["lancer","toString",7,null,"faintCall","secondRelic"]}';

    expect(parseCarriedRelics(text)).toEqual(['faintCall']);
  });

  it('survive from one visit to the next', () => {
    const storage = memoryStorage();

    saveCarriedRelics(() => storage, ['firstRites']);

    expect(loadCarriedRelics(() => storage)).toEqual(['firstRites']);
  });

  it('do no harm when the browser blocks storage', () => {
    const throwing: ChoiceStorage = { getItem: refuse, setItem: refuse };

    for (const source of [refuse, () => throwing]) {
      expect(loadCarriedRelics(source)).toEqual([]);
      expect(() => saveCarriedRelics(source, ['firstRites'])).not.toThrow();
    }
  });

  it('take up what another tab stored, and stay as they are when there is nothing to read', () => {
    const storage = memoryStorage();
    expect(refreshCarriedRelics(() => storage, ['firstRites'])).toEqual(['firstRites']);
    expect(refreshCarriedRelics(refuse, ['firstRites'])).toEqual(['firstRites']);

    saveCarriedRelics(() => storage, []);
    expect(refreshCarriedRelics(() => storage, ['firstRites'])).toEqual([]);
  });
});
