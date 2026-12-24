import { expect, test, type Page } from '@playwright/test';

/**
 * These play the built page through real input and watch the canvas's
 * `data-hero-x` and `data-shots-fired` attributes (see src/testView.ts).
 */

/**
 * Opens the game and waits until it is running with the hero in the middle.
 *
 * Headless Chromium sometimes reports a mouse at the top left corner while the
 * page loads, which sends the hero left. Putting the mouse in the middle first
 * gives every test the same starting point.
 */
async function openGame(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.locator('canvas')).toHaveAttribute('data-hero-x', /./);

  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await expectHeroAt(page, '0.00');
}

/** Waits for the hero to reach a position. */
async function expectHeroAt(page: Page, x: string): Promise<void> {
  await expect(page.locator('canvas')).toHaveAttribute('data-hero-x', x);
}

test('the hero fires without being asked', async ({ page }) => {
  await openGame(page);

  await expect
    .poll(async () => Number(await page.locator('canvas').getAttribute('data-shots-fired')))
    .toBeGreaterThan(5);
});

test.describe('keyboard and mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop controls');

  test('arrow keys and A/D steer the hero to each wall', async ({ page }) => {
    await openGame(page);

    for (const [key, wall] of [
      ['ArrowRight', '0.90'],
      ['ArrowLeft', '-0.90'],
      ['d', '0.90'],
      ['a', '-0.90'],
      ['D', '0.90'],
      ['A', '-0.90'],
    ] as const) {
      await page.keyboard.down(key);
      await expectHeroAt(page, wall);
      await page.keyboard.up(key);
    }
  });

  test('losing focus lets go of held keys', async ({ page }) => {
    await openGame(page);
    await page.keyboard.down('ArrowRight');
    await expectHeroAt(page, '0.90');

    await page.evaluate(() => window.dispatchEvent(new Event('blur')));

    // Were the right arrow still held, the two would cancel and nothing move.
    await page.keyboard.down('ArrowLeft');
    await expectHeroAt(page, '-0.90');
  });

  test('the hero heads for the mouse pointer', async ({ page }) => {
    await openGame(page);
    const { width, height } = page.viewportSize()!;

    await page.mouse.move(width - 1, height / 2);
    await expectHeroAt(page, '0.90');

    await page.mouse.move(1, height / 2);
    await expectHeroAt(page, '-0.90');

    await page.mouse.move(width / 2, height / 2);
    await expectHeroAt(page, '0.00');
  });
});

test.describe('touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone controls');

  test('dragging anywhere moves the hero by the distance dragged', async ({ page }) => {
    await openGame(page);
    // Playwright can only tap, so drags are sent through Chromium itself.
    const browser = await page.context().newCDPSession(page);

    /** Puts a finger down at one x, slides it to another and lifts it. */
    const drag = async (fromX: number, toX: number, y: number): Promise<void> => {
      for (const [type, points] of [
        ['touchStart', [{ x: fromX, y }]],
        ['touchMove', [{ x: toX, y }]],
        ['touchEnd', []],
      ] as const) {
        await browser.send('Input.dispatchTouchEvent', { type, touchPoints: [...points] });
      }
    };

    // On this 390 px wide screen the corridor's half width is 167.7 px, so
    // 60 px of drag is 60 / 167.7 * 1.25 = 0.45.
    await drag(40, 100, 300);
    await expectHeroAt(page, '0.45');

    // A new drag elsewhere carries on from where the hero is, without a jump.
    await drag(350, 290, 700);
    await expectHeroAt(page, '0.00');

    await drag(10, 380, 500);
    await expectHeroAt(page, '0.90');
  });
});
