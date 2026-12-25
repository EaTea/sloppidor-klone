/**
 * The bosses in the real page, tried by name from the address so that they come
 * at once. The page's clock is ours, so the fights play faster than real time.
 */
import { expect, test } from '@playwright/test';
import { startRun } from './helpers';

/** The narrowest and shortest phones the display has to fit, upright and on their side. */
const SIZES = [
  { width: 320, height: 640 },
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 568, height: 320 },
  { width: 640, height: 360 },
  { width: 844, height: 390 },
];

for (const size of SIZES) {
  test(`a boss’s health bar shows clear of the buttons at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.clock.install();
    await startRun(page, '?seed=1&boss=bulwark');
    const bar = page.getByRole('progressbar', { name: 'The Bulwark' });
    await expect(bar).toBeHidden();

    await page.clock.runFor(4_000);
    await expect(bar).toBeVisible();
    await expect(bar).toHaveAttribute('aria-valuenow', /^\d+$/);
    await page.evaluate(() => document.fonts.ready);

    const [name, track, sound, pause] = await Promise.all(
      ['#boss-name', '#boss-track', '#sound', '#pause'].map(async (id) =>
        (await page.locator(id).boundingBox())!,
      ),
    );
    for (const box of [name!, track!]) {
      for (const button of [sound!, pause!]) {
        const isClear =
          box.y >= button.y + button.height ||
          box.x + box.width <= button.x ||
          box.x >= button.x + button.width;
        expect(isClear).toBe(true);
      }
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }
    expect(pause!.x + pause!.width).toBeLessThanOrEqual(sound!.x);
    expect(sound!.x + sound!.width).toBeLessThanOrEqual(size.width);
  });
}

test('killing the Ossuary King wins the run', async ({ page }) => {
  await page.clock.install();
  // The scattergun hits with every pellet from the middle, where the hero stays.
  await startRun(page, '?seed=1&boss=ossuaryKing&weapon=scattergun');

  const won = page.getByRole('dialog', { name: 'The King is dust' });
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(won).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 60_000, intervals: [0] });

  await expect(won).toContainText(/walked out alive in \d+:\d\d, with \d+ demons? killed\./);
  const again = page.getByRole('button', { name: 'Run again' });
  await expect(again).toBeFocused();

  await again.click();
  await page.clock.runFor(100);
  await expect(won).toBeHidden();
  await expect(page.getByRole('progressbar')).toBeHidden();
  await expect(page.locator('#health')).toHaveText('100');
});
