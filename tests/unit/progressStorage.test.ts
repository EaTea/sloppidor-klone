import { describe, expect, it } from 'vitest';
import {
  BEST_SCORES_STORAGE_KEY,
  serialiseBestScores,
} from '../../src/app/bestScoresStorage';
import type { ChoiceStorage } from '../../src/app/loadoutStorage';
import {
  buyWithBones,
  loadProgress,
  parseProgress,
  PROGRESS_STORAGE_KEY,
  recordRunBones,
  refreshProgress,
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

/** Stored progress of a player who has beaten the King, with these fields. */
function wonText(bones: number, unlocked: unknown = []): string {
  return JSON.stringify({ version: 1, bones, hasBeatenKing: true, unlocked });
}

/** Storage holding one progress text, whose writes can be made to fail. */
function refusableStorage(text: string) {
  const items = new Map([[PROGRESS_STORAGE_KEY, text]]);
  const working = memoryStorage(items);
  const state = { isRefusing: false };
  const storage: ChoiceStorage = {
    getItem: working.getItem,
    setItem: (key, value) => (state.isRefusing ? refuse() : working.setItem(key, value)),
  };

  return { state, source: () => storage, stored: () => items.get(PROGRESS_STORAGE_KEY)! };
}

describe('the stored progress', () => {
  it('is written with a version and read back', () => {
    const progress = { bones: 123, hasBeatenKing: false, unlocked: [] };

    expect(serialiseProgress(progress)).toBe(
      '{"version":1,"bones":123,"hasBeatenKing":false,"unlocked":[]}',
    );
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

    expect(parseProgress(text)).toEqual({ bones: 0, hasBeatenKing: true, unlocked: [] });
  });

  it.each(['1', '"true"', 'null'])('drops only a flag of %s', (flag) => {
    const text = `{"version":1,"bones":7,"hasBeatenKing":${flag}}`;

    expect(parseProgress(text)).toEqual({ bones: 7, hasBeatenKing: false, unlocked: [] });
  });

  it('survives from one visit to the next, and grows with each run', () => {
    const storage = memoryStorage();

    const first = recordRunBones(() => storage, loadProgress(() => storage), LOST);
    recordRunBones(() => storage, first, LOST);

    expect(loadProgress(() => storage).progress).toEqual({ bones: 80, hasBeatenKing: false, unlocked: [] });
  });

  it('counts a remembered fastest win as having beaten the King', () => {
    const storage = memoryStorage(
      new Map([
        [BEST_SCORES_STORAGE_KEY, serialiseBestScores({ mostKills: 9, fastestWinSeconds: 300 })],
        [PROGRESS_STORAGE_KEY, serialiseProgress({ bones: 3000, hasBeatenKing: false, unlocked: [] })],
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
      progress: { bones: 950, hasBeatenKing: true, unlocked: [] },
      unsavedBones: 0,
    });
    // Once stored they are not added again.
    expect(recordRunBones(() => storage, update, LOST).progress.bones).toBe(990);
  });

  it('keeps fields that a later version of the game may add', () => {
    const items = new Map([
      [PROGRESS_STORAGE_KEY, '{"version":1,"bones":10,"hasBeatenKing":true,"relics":["x"]}'],
    ]);
    const storage = memoryStorage(items);

    recordRunBones(() => storage, loadProgress(() => storage), LOST);

    expect(JSON.parse(items.get(PROGRESS_STORAGE_KEY)!)).toEqual({
      version: 1,
      bones: 50,
      hasBeatenKing: true,
      unlocked: [],
      relics: ['x'],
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

    expect(recordRunBones(refuse, won, LOST).progress).toEqual({
      bones: 3030,
      hasBeatenKing: true,
      unlocked: [],
    });
  });

  it('goes by what is stored when another tab has less, never the larger', () => {
    const storage = memoryStorage();
    const known = recordRunBones(() => storage, loadProgress(() => storage), LOST);
    storage.setItem(PROGRESS_STORAGE_KEY, serialiseProgress({ bones: 5, hasBeatenKing: false, unlocked: [] }));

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

describe('what was bought, in storage', () => {
  it.each([
    ['is absent', '{"version":1,"bones":5,"hasBeatenKing":true}', []],
    ['is not a list', wonText(5, 'lancer'), []],
    ['is an object', wonText(5, { lancer: true }), []],
    [
      'has repeats, non-strings and unknown names',
      wonText(5, ['stormcaller', 7, null, 'sickle', 'toString', 'lancer', 'stormcaller']),
      ['lancer', 'stormcaller'],
    ],
  ])('is read when the field %s', (_case, text, unlocked) => {
    expect(parseProgress(text)).toEqual({ bones: 5, hasBeatenKing: true, unlocked });
  });

  it('holds relics and the second slot, in the order they are sold', () => {
    const { source, stored } = refusableStorage(wonText(5000, ['lancer']));

    const slot = buyWithBones(source, loadProgress(source), 'secondRelic');
    buyWithBones(source, slot, 'hollowBones');

    // Stored as bought, and put in order as it is read.
    expect(stored()).toBe(wonText(800, ['lancer', 'secondRelic', 'hollowBones']));
    expect(loadProgress(source).progress.unlocked).toEqual([
      'lancer',
      'hollowBones',
      'secondRelic',
    ]);
  });

  it('keeps names it does not know when it writes', () => {
    const { source, stored } = refusableStorage(wonText(900, ['sickle', 'sickle', 4]));

    const bought = buyWithBones(source, loadProgress(source), 'lancer');
    recordRunBones(source, bought, LOST);

    expect(JSON.parse(stored()).unlocked).toEqual(['lancer', 'sickle']);
    expect(bought.progress.unlocked).toEqual(['lancer']);
  });

  it('is bought and remembered', () => {
    const { source, stored } = refusableStorage(wonText(1000));

    const bought = buyWithBones(source, loadProgress(source), 'lancer');

    expect(bought.unsavedBones).toBe(0);
    expect(stored()).toBe(wonText(200, ['lancer']));
    expect(loadProgress(source).progress.unlocked).toEqual(['lancer']);
  });

  it('is not bought, nor written, when it cannot be afforded', () => {
    const { source, stored } = refusableStorage(wonText(799));
    const known = loadProgress(source);

    expect(buyWithBones(source, known, 'lancer')).toEqual(known);
    expect(stored()).toBe(wonText(799));
  });

  it('is paid for once when a refused purchase is stored after a run', () => {
    const { state, source, stored } = refusableStorage(wonText(1000));
    state.isRefusing = true;
    const held = buyWithBones(source, loadProgress(source), 'lancer');

    expect(held).toMatchObject({
      progress: { bones: 200, unlocked: ['lancer'] },
      unsavedBones: -800,
    });
    // Neither a refresh nor a second try changes anything while refused.
    expect(buyWithBones(source, refreshProgress(source, held), 'lancer')).toEqual(held);
    const afterRun = recordRunBones(source, held, LOST);
    expect(afterRun).toMatchObject({ progress: { bones: 240 }, unsavedBones: -760 });

    state.isRefusing = false;
    const saved = recordRunBones(source, afterRun, LOST);

    expect(saved).toMatchObject({ unsavedBones: 0, unsavedUnlocks: [] });
    expect(stored()).toBe(wonText(280, ['lancer']));
  });

  it('is paid for once each when two in a row are refused and one is stored elsewhere', () => {
    const { state, source, stored } = refusableStorage(wonText(2000));
    const otherTab = loadProgress(source);
    state.isRefusing = true;
    const first = buyWithBones(source, loadProgress(source), 'lancer');
    const held = buyWithBones(source, first, 'stormcaller');
    state.isRefusing = false;
    buyWithBones(source, otherTab, 'lancer');

    recordRunBones(source, held, LOST);

    expect(stored()).toBe(wonText(440, ['lancer', 'stormcaller']));
  });

  it('is not charged again to a stale second tab', () => {
    const { source, stored } = refusableStorage(wonText(2000));
    const tabA = loadProgress(source);
    const tabB = loadProgress(source);

    buyWithBones(source, tabA, 'lancer');
    const update = buyWithBones(source, tabB, 'lancer');

    expect(update.progress).toMatchObject({ bones: 1200, unlocked: ['lancer'] });
    expect(stored()).toBe(wonText(1200, ['lancer']));
  });

  it('is not charged twice when another tab stores a purchase this one could not', () => {
    const { state, source, stored } = refusableStorage(wonText(2000));
    const otherTab = loadProgress(source);
    state.isRefusing = true;
    const held = buyWithBones(source, loadProgress(source), 'lancer');
    state.isRefusing = false;
    buyWithBones(source, otherTab, 'lancer');

    const refreshed = refreshProgress(source, held);

    expect(refreshed).toMatchObject({
      progress: { bones: 1200 },
      unsavedBones: 0,
      unsavedUnlocks: [],
    });
    recordRunBones(source, held, LOST);
    expect(stored()).toBe(wonText(1240, ['lancer']));
  });

  it('refuses a stale tab what it can no longer afford, and refreshes its figures', () => {
    const { source, stored } = refusableStorage(wonText(1000));
    const tabA = loadProgress(source);
    const tabB = loadProgress(source);
    buyWithBones(source, tabA, 'lancer');

    const update = buyWithBones(source, tabB, 'stormcaller');

    expect(update.progress).toMatchObject({ bones: 200, unlocked: ['lancer'] });
    expect(stored()).toBe(wonText(200, ['lancer']));
  });

  it('never shows fewer than no bones when both tabs spent the same ones', () => {
    const { state, source } = refusableStorage(wonText(1000));
    const otherTab = loadProgress(source);
    state.isRefusing = true;
    const held = buyWithBones(source, loadProgress(source), 'lancer');
    state.isRefusing = false;
    buyWithBones(source, otherTab, 'stormcaller');

    expect(refreshProgress(source, held).progress).toMatchObject({
      bones: 0,
      unlocked: ['lancer', 'stormcaller'],
    });
  });

  it('is held by the page, and not written, over a newer version', () => {
    const newer = '{"version":2,"bones":500}';
    const { source, stored } = refusableStorage(newer);
    const won = recordRunBones(source, loadProgress(source), { bones: 900, outcome: 'won' });

    const bought = buyWithBones(source, won, 'lancer');

    expect(bought.progress).toMatchObject({ bones: 100, unlocked: ['lancer'] });
    expect(stored()).toBe(newer);
  });

  it('keeps what the last run did when refreshed or after buying', () => {
    const storage = memoryStorage();
    const won = recordRunBones(() => storage, loadProgress(() => storage), {
      bones: 900,
      outcome: 'won',
    });

    const after = buyWithBones(() => storage, refreshProgress(() => storage, won), 'lancer');

    expect(after).toMatchObject({ gathered: 900, opensUnlocks: true });
  });

  it('is no first win when another tab has won since this page was opened', () => {
    const { source } = refusableStorage('{"version":1,"bones":0,"hasBeatenKing":false}');
    const known = loadProgress(source);
    const win = { bones: 5, outcome: 'won' } as const;
    recordRunBones(source, known, win);

    expect(recordRunBones(source, known, win).opensUnlocks).toBe(false);
  });

  it('opens the unlocks once, even though the win is already a best score', () => {
    const items = new Map<string, string>();
    const storage = memoryStorage(items);
    const known = loadProgress(() => storage);
    // As src/main.ts does: best scores are recorded before the bones.
    items.set(
      BEST_SCORES_STORAGE_KEY,
      serialiseBestScores({ mostKills: 9, fastestWinSeconds: 300 }),
    );
    const win = { bones: 5, outcome: 'won' } as const;

    const first = recordRunBones(() => storage, known, win);

    expect(first.opensUnlocks).toBe(true);
    expect(recordRunBones(() => storage, first, win).opensUnlocks).toBe(false);
    // Nor in a later visit, or for someone who won before bones were kept.
    expect(recordRunBones(() => storage, loadProgress(() => storage), win).opensUnlocks).toBe(false);
  });
});
