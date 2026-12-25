import { describe, expect, it } from 'vitest';
import {
  loadSoundChoice,
  parseSoundChoice,
  saveSoundChoice,
  serialiseSoundChoice,
  SOUND_STORAGE_KEY,
} from '../../src/app/soundStorage';

/** Storage in memory. */
function createStorage() {
  const held = new Map<string, string>();
  return {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
  };
}

/** Storage a browser refuses to give. */
const blocked = (): never => {
  throw new Error('SecurityError');
};

describe('the stored sound choice', () => {
  it('goes there and back, with a version', () => {
    expect(serialiseSoundChoice(false)).toBe('{"version":1,"sound":"off"}');
    for (const isOn of [true, false]) {
      expect(parseSoundChoice(serialiseSoundChoice(isOn))).toBe(isOn);
    }
  });

  it.each([null, '', 'nonsense', 'null', '7', '{"version":2,"sound":"off"}', '{"version":1}'])(
    'makes nothing of %s',
    (text) => {
      expect(parseSoundChoice(text)).toBeNull();
    },
  );

  it('is on at first, then as saved', () => {
    const storage = createStorage();
    expect(loadSoundChoice(() => storage)).toBe(true);

    saveSoundChoice(() => storage, false);
    expect(storage.getItem(SOUND_STORAGE_KEY)).not.toBeNull();
    expect(loadSoundChoice(() => storage)).toBe(false);
  });

  it('survives blocked storage', () => {
    expect(loadSoundChoice(blocked)).toBe(true);
    expect(() => saveSoundChoice(blocked, false)).not.toThrow();
  });
});
