import { expect, test } from '@playwright/test';

/**
 * With seed 1 the first pair of gates offers damage on the left and shots on
 * the right. It is sent at 7 s of game time and arrives some 4.5 s later.
 */
for (const { side, pointerAt, heroX, taken, untouched } of [
  { side: 'left', pointerAt: 0, heroX: '-0.90', taken: '#damage', untouched: '#shots-at-once' },
  { side: 'right', pointerAt: 1, heroX: '0.90', taken: '#shots-at-once', untouched: '#damage' },
]) {
  test(`taking the first gate on the ${side} changes the stats shown`, async ({ page }) => {
    await page.goto('./?seed=1');
    // Steer only once the game is running, so a stray mouse report made while
    // loading cannot undo it (see controls.spec.ts).
    await expect(page.locator('canvas')).toHaveAttribute('data-hero-x', /./);
    const stat = page.locator(taken);
    const before = await stat.textContent();
    const untouchedBefore = await page.locator(untouched).textContent();
    await expect(page.locator('.stats')).toBeVisible();

    // The mouse steers on phones too, and holds the hero to one side.
    const { width, height } = page.viewportSize()!;
    await page.mouse.move(1 + pointerAt * (width - 2), height / 2);
    await expect(page.locator('canvas')).toHaveAttribute('data-hero-x', heroX);

    await expect(stat).not.toHaveText(before!, { timeout: 25_000 });
    expect(Number(await stat.textContent())).toBeGreaterThan(Number(before));
    await expect(page.locator(untouched)).toHaveText(untouchedBefore!);
  });
}
