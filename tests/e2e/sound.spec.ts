/**
 * The mute button and the sound in the real page. Nothing can be heard here, so
 * these check that the audio starts only when a browser allows it, that its
 * state follows the game, and that nothing breaks without it.
 */
import { expect, test, type Page } from '@playwright/test';
import { startRun } from './helpers';

/** The mute button; pressed means sound is on. */
function soundButton(page: Page) {
  return page.getByRole('button', { name: 'Sound' });
}

/** Keeps every audio context the page makes, so its state can be asked for. */
async function watchAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const made: AudioContext[] = [];
    Object.assign(window, {
      madeContexts: made,
      AudioContext: class extends AudioContext {
        constructor() {
          super();
          made.push(this);
        }
      },
    });
  });
}

/** The states of the contexts made so far. */
function audioStates(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (window as unknown as { madeContexts: AudioContext[] }).madeContexts.map(({ state }) => state),
  );
}

/** Collects errors and warnings from the page. */
function collectComplaints(page: Page): string[] {
  const complaints: string[] = [];
  page.on('pageerror', (error) => complaints.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      complaints.push(message.text());
    }
  });
  return complaints;
}

test('audio starts with the first press, not before, and without complaint', async ({ page }) => {
  const complaints = collectComplaints(page);
  await watchAudio(page);
  await page.goto('./');
  // Time enough for frames to have been drawn.
  await page.waitForTimeout(300);
  expect(await audioStates(page)).toEqual([]);

  await page.getByRole('button', { name: 'Start run' }).click();
  await expect.poll(() => audioStates(page)).toEqual(['running']);
  // Long enough for shots and music to have been made.
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Carry on' }).click();
  expect(complaints).toEqual([]);
});

test('a hidden tab suspends the audio, and carrying on wakes it', async ({ page }) => {
  await watchAudio(page);
  await startRun(page);
  await expect.poll(() => audioStates(page)).toEqual(['running']);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => audioStates(page)).toEqual(['suspended']);

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect.poll(() => audioStates(page)).toEqual(['running']);
});

test('muting mid-run stops the audio clock, and unmuting wakes it', async ({ page, isMobile }) => {
  await watchAudio(page);
  await startRun(page);
  await expect.poll(() => audioStates(page)).toEqual(['running']);

  // As a player would: a tap on a phone, the M key on a computer.
  const toggle = () => (isMobile ? soundButton(page).tap() : page.keyboard.press('m'));
  await toggle();
  await expect.poll(() => audioStates(page)).toEqual(['suspended']);
  await toggle();
  await expect.poll(() => audioStates(page)).toEqual(['running']);
});

test('the sound is muted by click or M, and remembered', async ({ page }) => {
  await watchAudio(page);
  await page.goto('./');
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'true');

  await soundButton(page).click();
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'false');
  // The click has not taken the focus from the panel's button.
  await expect(page.getByRole('button', { name: 'Start run' })).toBeFocused();
  await page.keyboard.press('m');
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('M');
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'false');

  await page.reload();
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'false');
  // Muted, a run needs no audio at all.
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await audioStates(page)).toEqual([]);

  // On the paused panel too, by keyboard.
  await page.getByRole('button', { name: 'Pause' }).click();
  await soundButton(page).press('Enter');
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible();
});

test('one tap toggles once, with or without a thumb steering', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone controls');
  await startRun(page);
  await soundButton(page).tap();
  // Long enough for the click that follows a tap to have arrived.
  await page.waitForTimeout(500);
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'false');

  const box = (await soundButton(page).boundingBox())!;
  const thumb = { id: 1, x: 100, y: 700 };
  const finger = { id: 2, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] });
  for (const isOn of ['true', 'false']) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [finger] });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [finger] });
    await expect(soundButton(page)).toHaveAttribute('aria-pressed', isOn);
  }
});

test('the game plays without Web Audio', async ({ page }) => {
  const complaints = collectComplaints(page);
  await page.addInitScript(() => {
    Object.assign(window, { AudioContext: undefined, webkitAudioContext: undefined });
  });
  await startRun(page);
  await expect
    .poll(async () => Number(await page.locator('canvas').getAttribute('data-shots-fired')))
    .toBeGreaterThan(5);
  await page.keyboard.press('m');
  await page.keyboard.press('m');
  await expect(soundButton(page)).toHaveAttribute('aria-pressed', 'true');
  expect(complaints).toEqual([]);
});
