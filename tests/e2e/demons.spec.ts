import { expect, test } from '@playwright/test';
import { startRun } from './helpers';

/**
 * With seed 1 the first wave has a group walking down the middle, so a hero who
 * never moves kills a demon within a few seconds.
 */
test('demons arrive and the hero’s kills show in the counter', async ({ page }) => {
  await startRun(page, '?seed=1');
  const hud = page.locator('.hud');
  await expect(hud).toContainText('Wave 1');

  await expect(page.locator('#kills')).not.toHaveText('0', { timeout: 15_000 });
  await expect(page.locator('#kills')).toBeVisible();
});
