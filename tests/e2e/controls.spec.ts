import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { expectHeroAt, startRun } from './helpers';

/**
 * These play the built page through real input and watch the canvas's
 * `data-hero-x` and `data-shots-fired` attributes (see src/testView.ts).
 */

/** A finger on the screen; `id` tells fingers apart. */
interface Finger {
  id: number;
  x: number;
  y: number;
}

/** Opens a way to send real touches, which Playwright itself can only tap. */
function openTouchscreen(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page);
}

/**
 * Sends one touch event. `fingers` lists only the fingers it is about: those
 * landing, moving or lifting. Others that are down stay down. An empty list with
 * `touchEnd` lifts them all.
 */
async function touch(
  touchscreen: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  fingers: readonly Finger[],
): Promise<void> {
  await touchscreen.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers] });
}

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
    const touchscreen = await openTouchscreen(page);

    /** Puts a finger down at one x, slides it to another and lifts it. */
    const drag = async (fromX: number, toX: number, y: number): Promise<void> => {
      await touch(touchscreen, 'touchStart', [{ id: 1, x: fromX, y }]);
      await touch(touchscreen, 'touchMove', [{ id: 1, x: toX, y }]);
      await touch(touchscreen, 'touchEnd', []);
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

  test('the hero turns back at once after a drag past the wall', async ({ page }) => {
    await startRun(page);
    const touchscreen = await openTouchscreen(page);

    await touch(touchscreen, 'touchStart', [{ id: 1, x: 40, y: 500 }]);
    await touch(touchscreen, 'touchMove', [{ id: 1, x: 370, y: 500 }]);
    await expectHeroAt(page, '0.90');

    // 60 px back is 0.45, although the finger is still far past the wall.
    await touch(touchscreen, 'touchMove', [{ id: 1, x: 310, y: 500 }]);
    await expectHeroAt(page, '0.45');
  });

  test('a stray second touch does not end the steering', async ({ page }) => {
    await startRun(page);
    const touchscreen = await openTouchscreen(page);
    const thumb = { id: 1, x: 100, y: 600 };
    const strayFinger = { id: 2, x: 300, y: 300 };

    await touch(touchscreen, 'touchStart', [thumb]);
    await touch(touchscreen, 'touchStart', [strayFinger]);
    await touch(touchscreen, 'touchEnd', [strayFinger]);

    await touch(touchscreen, 'touchMove', [{ ...thumb, x: 160 }]);
    await expectHeroAt(page, '0.45');
  });

  test('Pause and Carry on work while a thumb stays down', async ({ page }) => {
    await startRun(page);
    const touchscreen = await openTouchscreen(page);
    const thumb = { id: 1, x: 100, y: 700 };
    await touch(touchscreen, 'touchStart', [thumb]);

    for (const [name, isPanelOpenAfter] of [
      ['Pause', true],
      ['Carry on', false],
    ] as const) {
      const box = (await page.getByRole('button', { name }).boundingBox())!;
      const finger = { id: 2, x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await touch(touchscreen, 'touchStart', [finger]);
      await touch(touchscreen, 'touchEnd', [finger]);

      await expect(page.getByRole('dialog')).toBeVisible({ visible: isPanelOpenAfter });
    }
  });

  test('one tap on Pause pauses, and stays paused', async ({ page }) => {
    await startRun(page);
    await page.getByRole('button', { name: 'Pause' }).tap();

    // Long enough for the click that follows a tap to have arrived.
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
  });

  test('the title cannot be pinched larger, which a run could not undo', async ({ page }) => {
    await page.goto('./');
    const touchscreen = await openTouchscreen(page);

    // Two fingers start close together and spread apart.
    for (let gap = 20; gap <= 160; gap += 20) {
      await touch(touchscreen, gap === 20 ? 'touchStart' : 'touchMove', [
        { id: 1, x: 195, y: 300 - gap },
        { id: 2, x: 195, y: 300 + gap },
      ]);
    }
    await touch(touchscreen, 'touchEnd', []);

    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
  });
});
