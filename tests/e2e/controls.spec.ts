import { expect, test } from '@playwright/test';
import { expectHeroAt, startRun } from './helpers';

/**
 * These play the built page through real input and watch the canvas's
 * `data-hero-x` and `data-shots-fired` attributes (see src/testView.ts).
 */

test('the hero fires without being asked', async ({ page }) => {
  await startRun(page);

  await expect
    .poll(async () => Number(await page.locator('canvas').getAttribute('data-shots-fired')))
    .toBeGreaterThan(5);
});

test.describe('keyboard and mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop controls');

  test('arrow keys and A/D steer the hero to each wall', async ({ page }) => {
    await startRun(page);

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
    await startRun(page);
    await page.keyboard.down('ArrowRight');
    await expectHeroAt(page, '0.90');

    await page.evaluate(() => window.dispatchEvent(new Event('blur')));

    await page.getByRole('button', { name: 'Carry on' }).press('Enter');

    // Were the right arrow still held, the two would cancel and nothing move.
    await page.keyboard.down('ArrowLeft');
    await expectHeroAt(page, '-0.90');
  });

  test('the hero heads for the mouse pointer', async ({ page }) => {
    await startRun(page);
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
    await startRun(page);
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
