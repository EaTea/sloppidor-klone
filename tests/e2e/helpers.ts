/** Steps shared by the end-to-end tests. */
import { expect, type Page } from '@playwright/test';

/**
 * Opens the game, starts a run from the title and leaves the mouse in the
 * middle, where it keeps the hero. `query` is the address's query, such as
 * `?seed=1`.
 */
export async function startRun(page: Page, query = ''): Promise<void> {
  await page.goto(`./${query}`);
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await expectHeroAt(page, '0.00');
}

/**
 * Lets an idle run come to its end. The page's clock must already be the test's
 * own (`page.clock.install()`), so that it can be hurried.
 */
export async function playToGameOver(page: Page): Promise<void> {
  const over = page.getByRole('dialog', { name: 'You fell' });
  await expect(async () => {
    await page.clock.runFor(10_000);
    await expect(over).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 60_000, intervals: [0] });
}

/** Waits for the hero to reach a position. */
export async function expectHeroAt(page: Page, x: string): Promise<void> {
  await expect(page.locator('canvas')).toHaveAttribute('data-hero-x', x);
}

/** Volleys fired since the page loaded (see src/testView.ts). */
export async function shotsFired(page: Page): Promise<number> {
  return Number(await page.locator('canvas').getAttribute('data-shots-fired'));
}
