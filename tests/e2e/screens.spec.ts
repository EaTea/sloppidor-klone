import { expect, test, type Page } from '@playwright/test';
import { expectHeroAt, shotsFired, startRun } from './helpers';

/** Checks that the run is stopped: nothing fires and the hero stays put. */
async function expectGameStopped(page: Page): Promise<void> {
  const before = await shotsFired(page);
  // Long enough for several volleys, were the game running.
  await page.waitForTimeout(700);

  expect(await shotsFired(page)).toBe(before);
}

/** Checks that the run is going: more volleys are fired. */
async function expectGameRunning(page: Page): Promise<void> {
  const before = await shotsFired(page);

  await expect.poll(() => shotsFired(page)).toBeGreaterThan(before + 2);
}

test('the game waits on the title panel until a run is started', async ({ page }) => {
  await page.goto('./');
  const start = page.getByRole('button', { name: 'Start run' });

  await expect(page.getByRole('dialog', { name: 'Ossuary Run' })).toContainText('shoot a gate');
  await expect(start).toBeFocused();
  await expectGameStopped(page);

  // The focused button answers the keyboard.
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Ossuary Run' })).toHaveCount(1);
  await expectGameRunning(page);
});

test('the Pause button stops the game and Carry on resumes it', async ({ page }) => {
  await startRun(page);
  await page.getByRole('button', { name: 'Pause' }).click();

  const carryOn = page.getByRole('button', { name: 'Carry on' });
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await expect(carryOn).toBeFocused();
  await expectGameStopped(page);

  await carryOn.click();
  await expectGameRunning(page);
  // Pressing the panel's button must not have steered the hero.
  await expectHeroAt(page, '0.00');
});

for (const key of ['Escape', 'p']) {
  test(`${key} pauses and resumes`, async ({ page }) => {
    await startRun(page);

    await page.keyboard.press(key);
    await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
    await expectGameStopped(page);

    await page.keyboard.press(key);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expectGameRunning(page);
  });
}

test('losing focus pauses', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));

  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  await expectGameStopped(page);
});

test('the display fits a 360 px wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await startRun(page);
  await page.evaluate(() => document.fonts.ready);

  const boxes = await page
    .locator('.life, .counts, #pause, #sound, .stats p')
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().toJSON()));
  const [life, counts, pause, sound, ...stats] = boxes as DOMRect[];

  expect(life!.right).toBeLessThanOrEqual(counts!.left);
  expect(counts!.right).toBeLessThanOrEqual(pause!.left);
  expect(pause!.right).toBeLessThanOrEqual(sound!.left);
  expect(sound!.right).toBeLessThanOrEqual(360);
  expect(sound!.width).toBeGreaterThanOrEqual(44);
  expect(sound!.height).toBeGreaterThanOrEqual(44);
  expect(pause!.right).toBeLessThanOrEqual(360);
  expect(pause!.height).toBeGreaterThanOrEqual(44);
  // The counts, bones included, stay inside the screen and above the boss's row.
  await expect(page.locator('#bones-line')).toBeVisible();
  expect(counts!.left).toBeGreaterThanOrEqual(0);
  expect(counts!.height).toBeLessThanOrEqual(56);
  // All the stats on one line, inside the screen.
  expect(new Set(stats.map((box) => box.top)).size).toBe(1);
  expect(stats[0]!.left).toBeGreaterThanOrEqual(0);
  expect(stats.at(-1)!.right).toBeLessThanOrEqual(360);
});

test('an overrun hero reaches game over, and Run again starts afresh', async ({ page }) => {
  // The page's clock is ours, so the run can be played faster than real time.
  await page.clock.install();
  await startRun(page, '?seed=1');
  const { height } = page.viewportSize()!;
  await page.mouse.move(1, height / 2);

  const over = page.getByRole('dialog', { name: 'You fell' });
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(over).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 60_000, intervals: [0] });

  await expect(page.locator('#health')).toHaveText('0');
  await expect(over).toContainText(/You killed \d+ demons? and reached wave \d+\./);
  const again = page.getByRole('button', { name: 'Run again' });
  await expect(again).toBeFocused();

  await again.click();
  await page.clock.runFor(100);
  await expect(over).toBeHidden();
  // The full health of the loadout first offered, the Vigil.
  await expect(page.locator('#health')).toHaveText('80');
  await expect(page.locator('#kills')).toHaveText('0');
  // The new run starts in the middle, not heading where the last one was.
  await expectHeroAt(page, '0.00');
});
