import { describe, expect, it } from 'vitest';
import { NO_BEST_SCORES, type FinishedRun } from '../../src/app/bestScores';
import {
  BEST_SCORES_STORAGE_KEY,
  loadBestScores,
  parseBestScores,
  recordFinishedRun,
  serialiseBestScores,
} from '../../src/app/bestScoresStorage';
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

const RUN: FinishedRun = { kills: 40, seconds: 100, outcome: 'fell' };

describe('the stored best scores', () => {
  it('are written with a version and read back', () => {
    const bests = { mostKills: 1204, fastestWinSeconds: 312 };

    expect(serialiseBestScores(bests)).toBe(
      '{"version":1,"mostKills":1204,"fastestWinSeconds":312}',
    );
    expect(parseBestScores(serialiseBestScores(bests))).toEqual(bests);
    expect(parseBestScores(serialiseBestScores(NO_BEST_SCORES))).toEqual(NO_BEST_SCORES);
  });

  it.each([
    null,
    '',
    'lots',
    '{"version":1,',
    'null',
    '7',
    '[]',
    '{"mostKills":5,"fastestWinSeconds":5}',
    '{"version":0,"mostKills":5,"fastestWinSeconds":5}',
    '{"version":2,"mostKills":5,"fastestWinSeconds":5}',
  ])('are none when the stored text is %j', (text) => {
    expect(parseBestScores(text)).toEqual(NO_BEST_SCORES);
  });

  it.each(['-1', '1.5', '"9"', 'null', '1e300', '1e999', '{}'])('drop only kills of %s', (kills) => {
    const text = `{"version":1,"mostKills":${kills},"fastestWinSeconds":300}`;

    expect(parseBestScores(text)).toEqual({ mostKills: null, fastestWinSeconds: 300 });
  });

  it.each(['-1', '0', '"300"', '1e9', '1e999', 'true'])('drop only a time of %s', (seconds) => {
    const text = `{"version":1,"mostKills":7,"fastestWinSeconds":${seconds}}`;

    expect(parseBestScores(text)).toEqual({ mostKills: 7, fastestWinSeconds: null });
  });

  it('survive from one visit to the next', () => {
    const storage = memoryStorage();

    recordFinishedRun(() => storage, NO_BEST_SCORES, RUN);

    expect(loadBestScores(() => storage)).toEqual({ mostKills: 40, fastestWinSeconds: null });
  });

  it('do not lose a better score saved by another tab since the page opened', () => {
    const items = new Map([
      [BEST_SCORES_STORAGE_KEY, serialiseBestScores({ mostKills: 90, fastestWinSeconds: 300 })],
    ]);
    const storage = memoryStorage(items);

    const update = recordFinishedRun(() => storage, { mostKills: 20, fastestWinSeconds: null }, RUN);

    expect(update.newMostKills).toBe(false);
    expect(loadBestScores(() => storage)).toEqual({ mostKills: 90, fastestWinSeconds: 300 });
  });

  it('replace damaged text', () => {
    const storage = memoryStorage(new Map([[BEST_SCORES_STORAGE_KEY, '{oops']]));

    recordFinishedRun(() => storage, NO_BEST_SCORES, RUN);

    expect(loadBestScores(() => storage).mostKills).toBe(40);
  });

  it('are still held by the page when the browser blocks or fills storage', () => {
    const throwing: ChoiceStorage = { getItem: refuse, setItem: refuse };
    const full: ChoiceStorage = { getItem: () => null, setItem: refuse };

    for (const source of [refuse, () => throwing, () => full]) {
      expect(loadBestScores(source)).toEqual(NO_BEST_SCORES);
      const first = recordFinishedRun(source, NO_BEST_SCORES, RUN);
      const second = recordFinishedRun(source, first.bests, { ...RUN, kills: 41 });
      expect(second.newMostKills).toBe(true);
      expect(second.bests.mostKills).toBe(41);
    }
  });
});
