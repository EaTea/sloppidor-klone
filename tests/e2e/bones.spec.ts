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

/** Puts a text in storage before the game first reads it. */
async function storeBeforeVisit(page: Page, text: string): Promise<void> {
  await page.goto('./');
  await page.evaluate(([key, value]) => window.localStorage.setItem(key!, value!), [KEY, text]);
}

// One run only: playing a second to see it added would take too long on a busy
// computer, so the earlier savings are put in place instead.
test('bones are added to those saved, shown, and kept over a reload', async ({ page }) => {
  await page.clock.install();
  await storeBeforeVisit(page, '{"version":1,"bones":1200,"hasBeatenKing":false}');
  await startRun(page);
  await expect(page.locator('#bones-line')).toBeVisible();

  // The count lights as the first bones land. Short steps, so as not to pass it.
  await expect(async () => {
    await page.clock.runFor(200);
    await expect(page.locator('#bones-line')).toHaveAttribute('data-glow', 'true', {
      timeout: 100,
    });
  }).toPass({ timeout: 20_000, intervals: [0] });

  await playToGameOver(page);
  const gathered = await gatheredBones(page);
  expect(gathered).toBeGreaterThan(1);

  const total = 1200 + gathered;
  const totalShown = total.toLocaleString('en-US');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText(`${gathered} bones gathered, ${totalShown} saved.`);
  expect(await storedProgress(page)).toBe(
    `{"version":1,"bones":${total},"hasBeatenKing":false,"unlocked":[]}`,
  );

  await page.reload();
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(dialog).toContainText(`${totalShown} bones saved.`);
});

for (const query of ['?seed=1', '?weapon=lance']) {
  test(`a run with ${query} gives no bones and leaves storage alone`, async ({ page }) => {
    const stored = '{"version":1,"bones":50,"hasBeatenKing":false}';
    await page.clock.install();
    await storeBeforeVisit(page, stored);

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
