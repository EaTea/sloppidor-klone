/**
 * Best scores in the real page: kept between visits, and only for runs that
 * count. The page's clock is ours, so idle runs end quickly.
 */
import { expect, test, type Page } from '@playwright/test';
import { playToGameOver, startRun } from './helpers';

const KEY = 'ossuary-run:best-scores';

/** The stored text, as the game left it. */
function storedScores(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), KEY);
}

/** Puts a text in storage before the game first reads it, but not on reloads. */
async function storeBeforeVisit(page: Page, text: string): Promise<void> {
  await page.goto('./');
  await page.evaluate(([key, value]) => window.localStorage.setItem(key!, value!), [KEY, text]);
}

test('a finished run is remembered and shown on the title after a reload', async ({ page }) => {
  await page.clock.install();
  await page.goto('./?seed=1');
  const dialog = page.getByRole('dialog');
  await expect(dialog).not.toContainText('Best');

  await startRun(page, '?seed=1');
  await playToGameOver(page);
  // The first run ever: a best to beat, and nothing new about it.
  const kills = await page.locator('#kills').textContent();
  await expect(dialog).toContainText(`Best: ${kills} kills.`);
  await expect(dialog).not.toContainText('New best');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(dialog).toContainText(`Best: ${kills} kills.`);
});

test('a run that beats the stored best says so', async ({ page }) => {
  await page.clock.install();
  await storeBeforeVisit(page, '{"version":1,"mostKills":0,"fastestWinSeconds":312}');

  await startRun(page, '?seed=1');
  await playToGameOver(page);

  const kills = await page.locator('#kills').textContent();
  await expect(page.getByRole('dialog')).toContainText(
    `New best: ${kills} kills. Fastest win: 5:12.`,
  );
  expect(await storedScores(page)).toBe(
    `{"version":1,"mostKills":${kills},"fastestWinSeconds":312}`,
  );
});

test('damaged scores do not stop the game, and are replaced', async ({ page }) => {
  await page.clock.install();
  await storeBeforeVisit(page, '{oops');

  await startRun(page, '?seed=1');
  await playToGameOver(page);

  await expect(page.getByRole('dialog')).toContainText(/Best: \d+ kills\./);
  expect(await storedScores(page)).toContain('"version":1');
});

test('blocked storage does not stop the game', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.clock.install();

  await startRun(page, '?seed=1');
  await playToGameOver(page);

  await expect(page.getByRole('dialog')).toContainText(/Best: \d+ kills\./);
  expect(errors).toEqual([]);
});

for (const query of ['?seed=1&weapon=lance', '?seed=1&boss=bulwark']) {
  test(`a run tried with ${query} does not count`, async ({ page }) => {
    const stored = '{"version":1,"mostKills":0,"fastestWinSeconds":null}';
    await page.clock.install();
    await storeBeforeVisit(page, stored);
    await page.goto(`./${query}`);
    await expect(page.getByRole('dialog')).not.toContainText('Best');

    await startRun(page, query);
    await playToGameOver(page);

    await expect(page.getByRole('dialog')).not.toContainText(/best/i);
    expect(await storedScores(page)).toBe(stored);
  });
}
