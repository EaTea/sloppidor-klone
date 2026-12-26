import { describe, expect, it } from 'vitest';
import {
  BEST_SCORES_STORAGE_KEY,
  serialiseBestScores,
} from '../../src/app/bestScoresStorage';
import type { ChoiceStorage } from '../../src/app/loadoutStorage';
import {
  loadProgress,
  parseProgress,
  PROGRESS_STORAGE_KEY,
  recordRunBones,
  serialiseProgress,
} from '../../src/app/progressStorage';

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

const LOST = { bones: 40, outcome: 'fell' } as const;

describe('the stored progress', () => {
  it('is written with a version and read back', () => {
    const progress = { bones: 123, hasBeatenKing: false };

    expect(serialiseProgress(progress)).toBe('{"version":1,"bones":123,"hasBeatenKing":false}');
    expect(parseProgress(serialiseProgress(progress))).toEqual(progress);
  });

  it.each([
    null,
    '',
    '{"version":1,',
    'null',
    '7',
    '[]',
    '{"bones":5,"hasBeatenKing":true}',
    '{"version":2,"bones":5,"hasBeatenKing":true}',
  ])('is none when the stored text is %j', (text) => {
    expect(parseProgress(text)).toBeNull();
  });

  it.each(['-1', '1.5', '"9"', 'null', '1000001', '1e999', '{}'])('drops only bones of %s', (bones) => {
    const text = `{"version":1,"bones":${bones},"hasBeatenKing":true}`;

    expect(parseProgress(text)).toEqual({ bones: 0, hasBeatenKing: true });
  });

  it.each(['1', '"true"', 'null'])('drops only a flag of %s', (flag) => {
    const text = `{"version":1,"bones":7,"hasBeatenKing":${flag}}`;

    expect(parseProgress(text)).toEqual({ bones: 7, hasBeatenKing: false });
  });

  it('survives from one visit to the next, and grows with each run', () => {
    const storage = memoryStorage();

    const first = recordRunBones(() => storage, loadProgress(() => storage), LOST);
    recordRunBones(() => storage, first, LOST);

    expect(loadProgress(() => storage).progress).toEqual({ bones: 80, hasBeatenKing: false });
  });

  it('counts a remembered fastest win as having beaten the King', () => {
    const storage = memoryStorage(
      new Map([
        [BEST_SCORES_STORAGE_KEY, serialiseBestScores({ mostKills: 9, fastestWinSeconds: 300 })],
        [PROGRESS_STORAGE_KEY, serialiseProgress({ bones: 3000, hasBeatenKing: false })],
      ]),
    );

    const known = loadProgress(() => storage);

    expect(known.progress.hasBeatenKing).toBe(true);
    expect(recordRunBones(() => storage, known, LOST).progress.bones).toBe(3040);
  });

  it('adds to what another tab has saved since the page opened', () => {
    const storage = memoryStorage();
    const thisTab = loadProgress(() => storage);
    const otherTab = loadProgress(() => storage);

    recordRunBones(() => storage, otherTab, { bones: 100, outcome: 'fell' });
    const update = recordRunBones(() => storage, thisTab, LOST);

    expect(update).toMatchObject({ gathered: 40 });
    expect(update.progress.bones).toBe(140);
  });

  it('adds bones it could not store to what another tab has stored since', () => {
    const storage = memoryStorage();
    const blocked: ChoiceStorage = { getItem: storage.getItem, setItem: refuse };
    const failed = recordRunBones(() => blocked, loadProgress(() => storage), LOST);
    recordRunBones(() => storage, loadProgress(() => storage), { bones: 900, outcome: 'won' });

    const update = recordRunBones(() => storage, failed, { bones: 10, outcome: 'fell' });

    expect(update).toMatchObject({
      progress: { bones: 950, hasBeatenKing: true },
      unsavedBones: 0,
    });
    // Once stored they are not added again.
    expect(recordRunBones(() => storage, update, LOST).progress.bones).toBe(990);
  });

  it('keeps fields that a later version of the game may add', () => {
    const items = new Map([
      [PROGRESS_STORAGE_KEY, '{"version":1,"bones":10,"hasBeatenKing":true,"unlocked":["x"]}'],
    ]);
    const storage = memoryStorage(items);

    recordRunBones(() => storage, loadProgress(() => storage), LOST);

    expect(JSON.parse(items.get(PROGRESS_STORAGE_KEY)!)).toEqual({
      version: 1,
      bones: 50,
      hasBeatenKing: true,
      unlocked: ['x'],
    });
  });

  it('never writes over what a newer version stored, but still counts', () => {
    const newer = '{"version":2,"bones":500,"unlocked":["x"]}';
    const items = new Map([[PROGRESS_STORAGE_KEY, newer]]);
    const storage = memoryStorage(items);

    const first = recordRunBones(() => storage, loadProgress(() => storage), LOST);
    const second = recordRunBones(() => storage, first, LOST);

    expect(items.get(PROGRESS_STORAGE_KEY)).toBe(newer);
    expect(second.progress.bones).toBe(80);
  });

  it('remembers a win of this visit when storage is blocked', () => {
    const won = recordRunBones(refuse, loadProgress(refuse), { bones: 2990, outcome: 'won' });

    expect(recordRunBones(refuse, won, LOST).progress).toEqual({ bones: 3030, hasBeatenKing: true });
  });

  it('goes by what is stored when another tab has less, never the larger', () => {
    const storage = memoryStorage();
    const known = recordRunBones(() => storage, loadProgress(() => storage), LOST);
    storage.setItem(PROGRESS_STORAGE_KEY, serialiseProgress({ bones: 5, hasBeatenKing: false }));

    expect(recordRunBones(() => storage, known, LOST).progress.bones).toBe(45);
  });

  it('starts from what the page knows when the stored text is gone or damaged', () => {
    const items = new Map<string, string>();
    const storage = memoryStorage(items);
    const known = recordRunBones(() => storage, loadProgress(() => storage), LOST);
    items.set(PROGRESS_STORAGE_KEY, '{oops');

    expect(recordRunBones(() => storage, known, LOST).progress.bones).toBe(80);
    expect(loadProgress(() => storage).progress.bones).toBe(80);
  });

  it('is still held by the page when the browser blocks or fills storage', () => {
    const throwing: ChoiceStorage = { getItem: refuse, setItem: refuse };
    const full: ChoiceStorage = {
      getItem: (key) =>
        key === PROGRESS_STORAGE_KEY ? '{"version":1,"bones":10,"hasBeatenKing":false}' : null,
      setItem: refuse,
    };

    for (const [source, start] of [
      [refuse, 0],
      [() => throwing, 0],
      [() => full, 10],
    ] as const) {
      const first = recordRunBones(source, loadProgress(source), LOST);
      const second = recordRunBones(source, first, LOST);
      expect(second.progress.bones).toBe(start + 80);
    }
  });
});
