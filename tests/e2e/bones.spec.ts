/**
 * Bones in the real page: saved when a run ends, and only for runs that give
 * them. The page's clock is ours, so idle runs end quickly.
 */
import { expect, test, type Page } from '@playwright/test';
import { playToGameOver, startRun } from './helpers';

const KEY = 'ossuary-run:progress';

/**
 * Makes the seed an unseeded run draws the same each time, so that these tests
 * repeat while the address stays free of `?seed=`.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.25;
  });
});

/** The stored text, as the game left it. */
function storedProgress(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), KEY);
}

/** The bones counted in the run that has just ended. */
async function gatheredBones(page: Page): Promise<number> {
  return Number(await page.locator('#bones').textContent());
}

test('bones are saved, shown, kept over a reload and added to', async ({ page }) => {
  await page.clock.install();
  await startRun(page);
  await expect(page.locator('#bones-line')).toBeVisible();
  await playToGameOver(page);
  const first = await gatheredBones(page);
  expect(first).toBeGreaterThan(1);

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(`${first} bones gathered, ${first} saved.`);
  expect(await storedProgress(page)).toBe(
    `{"version":1,"bones":${first},"hasBeatenKing":false}`,
  );

  await page.reload();
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(dialog).toContainText(`${first} bones saved.`);

  await startRun(page);
  await playToGameOver(page);
  const second = await gatheredBones(page);
  await expect(dialog).toContainText(
    `${second} bones gathered, ${(first + second).toLocaleString('en-US')} saved.`,
  );
});

for (const query of ['?seed=1', '?weapon=lance']) {
  test(`a run with ${query} gives no bones and leaves storage alone`, async ({ page }) => {
    const stored = '{"version":1,"bones":50,"hasBeatenKing":false}';
    await page.clock.install();
    await page.goto('./');
    await page.evaluate(([key, value]) => window.localStorage.setItem(key!, value!), [KEY, stored]);

    await startRun(page, query);
    await expect(page.locator('#bones-line')).toBeHidden();
    await playToGameOver(page);

    await expect(page.getByRole('dialog')).not.toContainText(/bone/i);
    expect(await storedProgress(page)).toBe(stored);
  });
}

test('blocked storage does not stop the game, and bones are still counted', async ({ page }) => {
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

  await startRun(page);
  await playToGameOver(page);

  await expect(page.getByRole('dialog')).toContainText(/\d+ bones? gathered, [\d,]+ saved\./);
  expect(errors).toEqual([]);
});
