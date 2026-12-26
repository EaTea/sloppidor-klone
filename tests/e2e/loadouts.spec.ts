import { expect, test, type Page } from '@playwright/test';
import { playToGameOver, startRun } from './helpers';

/** The radio button of a loadout, whose name starts with the loadout's. */
function choice(page: Page, name: string) {
  return page.getByRole('radio', { name: new RegExp(`^${name}`) });
}

test('a loadout is chosen by keyboard, started and remembered', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop controls');
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Start run' })).toBeFocused();
  await expect(choice(page, 'Vigil')).toBeChecked();

  await page.keyboard.press('Shift+Tab');
  await expect(choice(page, 'Vigil')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(choice(page, 'Butcher')).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(choice(page, 'Alchemist')).toBeChecked();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');

  await expect(page.locator('#weapon-name')).toHaveText('Fire flask');
  await expect(page.locator('#health')).toHaveText('60');

  // Steering keys steer, and do not change the choice behind the run.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toContainText('Alchemist.');
  await expect(page.getByRole('radio')).toHaveCount(0);

  await page.reload();
  await expect(choice(page, 'Alchemist')).toBeChecked();
});

test('Enter starts the run straight from a clicked loadout', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop controls');
  await page.goto('./');
  await choice(page, 'Butcher').click();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#weapon-name')).toHaveText('Scattergun');
});

test('a loadout can be tapped while a thumb stays down', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone controls');
  await page.goto('./');
  const card = (await page.locator('.loadout', { hasText: 'Butcher' }).boundingBox())!;
  const thumb = { x: 20, y: page.viewportSize()!.height - 20, id: 0 };
  const finger = { x: card.x + card.width / 2, y: card.y + card.height / 2, id: 1 };

  // Playwright's own taps lift every finger, so the touches are sent by hand.
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb, finger] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] });

  await expect(choice(page, 'Butcher')).toBeChecked();
});

test('a loadout is tapped, and another picked for the next run', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone controls');
  await page.clock.install();
  await page.goto('./?seed=1');

  // The Vigil is run first: an idle one ends soonest, which keeps the test quick.
  await choice(page, 'Butcher').tap();
  await expect(choice(page, 'Butcher')).toBeChecked();
  await choice(page, 'Vigil').tap();
  await page.getByRole('button', { name: 'Start run' }).tap();
  await page.clock.runFor(100);
  await expect(page.locator('#weapon-name')).toHaveText('Crossbow');
  await expect(page.locator('#health')).toHaveText('80');

  await playToGameOver(page);
  await expect(choice(page, 'Vigil')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Run again' })).toBeFocused();
  await choice(page, 'Butcher').tap();
  await page.getByRole('button', { name: 'Run again' }).tap();
  await page.clock.runFor(100);
  await expect(page.locator('#weapon-name')).toHaveText('Scattergun');
  await expect(page.locator('#health')).toHaveText('100');

  await page.reload();
  await expect(choice(page, 'Butcher')).toBeChecked();
});

test('a weapon asked for in the address replaces the choice', async ({ page }) => {
  await page.goto('./?weapon=lance');

  await expect(page.getByRole('radio')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toContainText('Trying the Lance');
  await startRun(page, '?weapon=lance');
  await expect(page.locator('#weapon-name')).toHaveText('Lance');
  await expect(page.locator('#health')).toHaveText('100');
});

/**
 * The two longest pairs of lines about best scores and bones: with a win
 * remembered there is a time to show, and without one the cap on bones applies.
 */
const LONGEST_LINES = [
  { line: 'a fastest win', fastestWin: 3599 },
  { line: 'bones at the cap', fastestWin: null },
] as const;

for (const [width, height] of [
  [360, 640],
  // The same phone with the browser's bars showing, and the smallest ones.
  [360, 560],
  [320, 568],
  [568, 320],
  [640, 360],
  [844, 390],
] as const) {
  for (const { line, fastestWin } of LONGEST_LINES) {
    test(`the panels fit ${width}x${height} with ${line}`, async ({ page, isMobile }) => {
      // The size is set here, so once is enough, and playing to the end is slow.
      test.skip(!isMobile, 'phone sizes');
      await page.setViewportSize({ width, height });
      await page.clock.install();
      // The longest lines likely, so that they have to fit as well. No `?seed=`,
      // which would hide the bones, so the seed drawn is fixed here instead.
      await page.addInitScript((seconds) => {
        Math.random = () => 0.25;
        window.localStorage.setItem(
          'ossuary-run:best-scores',
          `{"version":1,"mostKills":12345,"fastestWinSeconds":${seconds}}`,
        );
        window.localStorage.setItem(
          'ossuary-run:progress',
          '{"version":1,"bones":999999,"hasBeatenKing":false}',
        );
      }, fastestWin);
      await page.goto('./');
      await expect(page.getByRole('dialog')).toContainText('Best: 12,345 kills.');
      await expect(page.getByRole('dialog')).toContainText('999,999 bones saved.');
      // Measured in the game's own letters, not the stand-ins shown before them.
      await page.evaluate(() => document.fonts.ready);

      /** Nothing scrolls, leaves the screen, overlaps, or is too small. */
      const expectToFit = async (): Promise<void> => {
        const layout = await page.locator('.overlay').evaluate((overlay) => {
          const parts = [...overlay.querySelectorAll('h1, h2, p, .loadout, button')]
            // The heading is kept, unseen, for screen readers off the title.
            .filter((part) => part.getBoundingClientRect().height > 1)
            // The mute button lies over every panel, so it must keep clear too.
            .concat(document.getElementById('sound')!)
            .map((part) => part.getBoundingClientRect().toJSON() as DOMRect);
          const texts = [...overlay.querySelectorAll('p, .loadout span, .loadout b, button')];

          return {
            scrolls:
              overlay.scrollHeight > overlay.clientHeight ||
              overlay.scrollWidth > overlay.clientWidth,
            parts,
            smallestText: Math.min(
              ...texts.map((text) => parseFloat(getComputedStyle(text).fontSize)),
            ),
          };
        });

        expect(layout.scrolls).toBe(false);
        expect(layout.smallestText).toBeGreaterThanOrEqual(13);
        for (const [index, part] of layout.parts.entries()) {
          expect(part.left).toBeGreaterThanOrEqual(0);
          expect(part.top).toBeGreaterThanOrEqual(0);
          expect(part.right).toBeLessThanOrEqual(width);
          expect(part.bottom).toBeLessThanOrEqual(height);
          expect(part.height).toBeGreaterThanOrEqual(20);
          for (const other of layout.parts.slice(index + 1)) {
            const overlaps =
              part.left < other.right &&
              other.left < part.right &&
              part.top < other.bottom &&
              other.top < part.bottom;
            expect(overlaps).toBe(false);
          }
        }
      };

      await expectToFit();
      for (const card of await page.locator('.loadout').all()) {
        expect((await card.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }

      await page.getByRole('button', { name: 'Start run' }).click();
      await playToGameOver(page);
      await expectToFit();
    });
  }
}
