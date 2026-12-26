/**
 * The unlock screen in the real page: reached after a win, buys with the saved
 * bones, and goes back to the panel it came from.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectToFit, PHONE_SIZES, playToGameOver } from './helpers';

const KEY = 'ossuary-run:progress';

/** Progress with the King beaten, this many bones and nothing bought. */
function beaten(bones: number): string {
  return `{"version":1,"bones":${bones},"hasBeatenKing":true,"unlocked":[]}`;
}

/**
 * Opens the game with this progress stored. It is put there once, not on every
 * load, so that a reload shows what the game stored. The seed drawn is fixed, as
 * in bones.spec.ts: `?seed=` would hide the unlocks.
 */
async function visitWith(page: Page, progress: string): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      Math.random = () => 0.25;
      if (!window.sessionStorage.getItem('stored')) {
        window.sessionStorage.setItem('stored', 'yes');
        window.localStorage.setItem(key!, value!);
      }
    },
    [KEY, progress],
  );
  await page.goto('./');
}

/** Presses are ignored for a moment after the panel is swapped; waits it out. */
function settle(page: Page): Promise<void> {
  return page.waitForTimeout(500);
}

/** Presses as the project's player would: a tap on the phone, else a key. */
async function press(page: Page, button: Locator, isMobile: boolean): Promise<void> {
  await settle(page);
  if (isMobile) {
    await button.tap();
  } else {
    await button.focus();
    await page.keyboard.press('Enter');
  }
}

/** The buttons the tests press. */
function buttons(page: Page) {
  return {
    unlocks: page.getByRole('button', { name: 'Unlocks' }),
    back: page.getByRole('button', { name: 'Back' }),
    lancer: page.getByRole('button', { name: 'Buy Lancer for 800 bones' }),
    stormcaller: page.getByRole('button', { name: 'Buy Stormcaller for 800 bones' }),
  };
}

test('there is no way to the unlocks before a win', async ({ page }) => {
  await visitWith(page, '{"version":1,"bones":2000,"hasBeatenKing":false}');
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(buttons(page).unlocks).toHaveCount(0);
});

test('there is no way to the unlocks where runs give no bones', async ({ page }) => {
  await visitWith(page, beaten(2000));
  await expect(buttons(page).unlocks).toBeVisible();
  await page.goto('./?seed=1');
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(buttons(page).unlocks).toHaveCount(0);
});

test('the Lancer is bought, which picks it, started and kept', async ({ page, isMobile }) => {
  const { unlocks, back, lancer, stormcaller } = buttons(page);
  await visitWith(page, beaten(1000));
  await expect(page.getByRole('button', { name: 'Start run' })).toBeFocused();

  await press(page, unlocks, isMobile);
  const dialog = page.getByRole('dialog', { name: 'Unlocks' });
  await expect(dialog).toContainText('1,000 bones to spend.');
  await expect(back).toBeFocused();

  await press(page, lancer, isMobile);
  await expect(dialog).toContainText('200 bones to spend.');
  await expect(dialog).toContainText('✓ Bought');
  await expect(page.locator('#unlock-news')).toHaveText(
    'Lancer bought, and picked for your next run.',
  );
  await expect(lancer).toHaveCount(0);
  await expect(back).toBeFocused();
  const stored = () => page.evaluate((key) => window.localStorage.getItem(key), KEY);
  const bought = '{"version":1,"bones":200,"hasBeatenKing":true,"unlocked":["lancer"]}';
  expect(await stored()).toBe(bought);

  await expect(dialog).toContainText('600 more bones needed');
  await expect(stormcaller).toHaveAttribute('aria-disabled', 'true');
  // Forced, as Playwright holds that such a button cannot be pressed.
  await stormcaller.click({ force: true });
  await expect(dialog).toContainText('200 bones to spend.');
  expect(await stored()).toBe(bought);

  await press(page, back, isMobile);
  await expect(unlocks).toBeFocused();
  await expect(page.locator('#unlock-news')).toBeEmpty();
  // Whoever buys a loadout wants to play it, so it is already picked.
  await expect(page.getByRole('radio', { name: /^Lancer/ })).toBeChecked();
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.locator('#weapon-name')).toHaveText('Lance');

  await page.reload();
  await expect(page.getByRole('radio', { name: /^Lancer/ })).toBeChecked();
});

test('Escape goes back, and P does not', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop controls');
  await visitWith(page, beaten(100));
  await buttons(page).unlocks.click();

  await page.keyboard.press('p');
  await expect(page.getByRole('dialog', { name: 'Unlocks' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Ossuary Run' })).toBeVisible();
  await expect(buttons(page).unlocks).toBeFocused();
});

test('a double tap on Back does not start a run', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone controls');
  const { unlocks, back } = buttons(page);
  await visitWith(page, beaten(100));
  await unlocks.tap();
  await settle(page);

  const box = (await back.boundingBox())!;
  const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.touchscreen.tap(...middle);
  const start = (await page.getByRole('button', { name: 'Start run' }).boundingBox())!;
  await page.touchscreen.tap(start.x + start.width / 2, start.y + start.height / 2);

  await expect(page.getByRole('dialog', { name: 'Ossuary Run' })).toBeVisible();
});

test('from game over the unlocks lead back to it, words and all', async ({ page, isMobile }) => {
  const { unlocks, back } = buttons(page);
  await page.clock.install();
  await visitWith(page, beaten(1000));
  await page.getByRole('button', { name: 'Start run' }).click();
  await playToGameOver(page);

  const over = page.getByRole('dialog', { name: 'You fell' });
  const words = await over.locator('#panel-message, #panel-bones').allTextContents();
  await expect(unlocks).toBeVisible();

  await page.clock.runFor(500);
  await press(page, unlocks, isMobile);
  await expect(page.getByRole('dialog', { name: 'Unlocks' })).toBeVisible();
  await page.clock.runFor(500);
  await press(page, back, isMobile);

  await expect(over).toBeVisible();
  expect(await over.locator('#panel-message, #panel-bones').allTextContents()).toEqual(words);
  await expect(unlocks).toBeFocused();
});

for (const [width, height] of PHONE_SIZES) {
  test(`the unlock panel fits ${width}x${height}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone sizes');
    await page.setViewportSize({ width, height });
    const { unlocks, lancer } = buttons(page);
    // Enough for one, so that both a button and what is missing are shown.
    await visitWith(page, beaten(900));
    await unlocks.click();
    await page.evaluate(() => document.fonts.ready);
    await expectToFit(page, width, height);
    expect((await lancer.boundingBox())!.height).toBeGreaterThanOrEqual(44);

    await settle(page);
    await lancer.click();
    await expectToFit(page, width, height);
  });
}
