/** Steps shared by the end-to-end tests. */
import { expect, test, type Page } from '@playwright/test';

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
 * own (`page.clock.install()`), so that it can be hurried. It still draws every
 * frame of a run, which takes most of a test's usual time by itself, so the test
 * is given three times as long.
 */
export async function playToGameOver(page: Page): Promise<void> {
  test.slow();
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

/** The phone sizes the panels must fit, upright and on their side. */
export const PHONE_SIZES = [
  [360, 640],
  // The same phone with the browser's bars showing, and the smallest ones.
  [360, 560],
  [320, 568],
  [568, 320],
  [640, 360],
  [844, 390],
] as const;

/** Nothing scrolls, leaves the screen, overlaps, spills its tile, or is too small. */
export async function expectToFit(page: Page, width: number, height: number): Promise<void> {
  const layout = await page.locator('.overlay').evaluate((overlay) => {
    const parts = [...overlay.querySelectorAll('h1, h2, p, .loadout, .loadout-details, .unlock, button')]
      // The heading is kept, unseen, for screen readers off the title, and so is
      // the news of a purchase.
      .filter((part) => part.getBoundingClientRect().height > 1)
      // The mute button lies over every panel, so it must keep clear too.
      .concat(document.getElementById('sound')!);
    const boxes = parts.map((part) => part.getBoundingClientRect().toJSON() as DOMRect);
    // A row for sale holds its own button, which must not count as overlapping it.
    const nested = parts.map((part) => parts.map((other) => part.contains(other)));
    const texts = [
      ...overlay.querySelectorAll(
        'p, .loadout span, .loadout b, .loadout-details span, .unlock span, .unlock b, button',
      ),
    ];

    // Names on tiles, in letters rather than boxes, against the inside of the border.
    const spilled = [...overlay.querySelectorAll('.tiled .loadout-card')].filter((card) => {
      const name = document.createRange();
      name.selectNodeContents(card.querySelector('.loadout-name')!);
      return name.getBoundingClientRect().width > card.clientWidth;
    });

    return {
      spilledNames: spilled.map((card) => card.textContent),
      scrolls:
        overlay.scrollHeight > overlay.clientHeight || overlay.scrollWidth > overlay.clientWidth,
      parts: boxes,
      nested,
      smallestText: Math.min(...texts.map((text) => parseFloat(getComputedStyle(text).fontSize))),
    };
  });

  expect(layout.scrolls).toBe(false);
  expect(layout.spilledNames).toEqual([]);
  expect(layout.smallestText).toBeGreaterThanOrEqual(13);
  for (const [index, part] of layout.parts.entries()) {
    expect(part.left).toBeGreaterThanOrEqual(0);
    expect(part.top).toBeGreaterThanOrEqual(0);
    expect(part.right).toBeLessThanOrEqual(width);
    expect(part.bottom).toBeLessThanOrEqual(height);
    expect(part.height).toBeGreaterThanOrEqual(20);
    for (const [otherIndex, other] of layout.parts.entries()) {
      if (otherIndex <= index || layout.nested[index]![otherIndex]) {
        continue;
      }
      const overlaps =
        part.left < other.right &&
        other.left < part.right &&
        part.top < other.bottom &&
        other.top < part.bottom;
      expect(overlaps).toBe(false);
    }
  }
}
