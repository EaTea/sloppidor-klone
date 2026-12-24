import { expect, test } from '@playwright/test';

/**
 * With seed 1 the first wave has a group walking down the middle, so a hero who
 * never moves kills a demon within a few seconds.
 */
test('demons arrive and the hero’s kills show in the counter', async ({ page }) => {
  await page.goto('./?seed=1');
  const hud = page.locator('.hud');
  await expect(hud).toContainText('Wave 1');

  // Keep a stray mouse report from steering the hero away (see controls.spec.ts).
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);

  await expect(page.locator('#kills')).not.toHaveText('0', { timeout: 15_000 });
  await expect(page.locator('#kills')).toBeVisible();
});
