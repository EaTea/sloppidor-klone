import { expect, test, type Page } from '@playwright/test';

/** The time between the frames of a 144 Hz screen. */
const FRAME_MILLISECONDS = 1000 / 144;

/**
 * Takes the page's animation frames into the test's hands, so that they come
 * only when `runFrames` asks, as far apart as it says. Must run before the page
 * loads.
 */
async function controlFrames(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let waiting: FrameRequestCallback[] = [];
    let time = 0;
    window.requestAnimationFrame = (callback) => waiting.push(callback);
    Object.assign(window, {
      /** Runs frames and returns the canvas as it was after each. */
      runFrames(count: number, milliseconds: number): string[] {
        const canvas = document.querySelector('canvas')!;
        time = Math.max(time, performance.now());

        return Array.from({ length: count }, () => {
          time += milliseconds;
          const callbacks = waiting;
          waiting = [];
          callbacks.forEach((callback) => callback(time));
          return canvas.toDataURL();
        });
      },
    });
  });
}

/** Runs 144 Hz frames and returns the pictures they drew. */
function runFrames(page: Page, count: number): Promise<string[]> {
  return page.evaluate(
    ([frames, milliseconds]) =>
      (
        window as unknown as { runFrames: (count: number, milliseconds: number) => string[] }
      ).runFrames(frames!, milliseconds!),
    [count, FRAME_MILLISECONDS],
  );
}

/** How many of the pictures are the same as the one just before. */
function repeats(pictures: readonly string[]): number {
  return pictures.filter((picture, index) => picture === pictures[index - 1]).length;
}

test('a 144 Hz screen gets a new picture every frame, and a still one when paused', async ({
  page,
}) => {
  await controlFrames(page);
  await page.goto('./?seed=1');
  await page.getByRole('button', { name: 'Start run' }).click();
  // Let the run get going: the first frame makes up for the time spent loading.
  await runFrames(page, 30);

  // Without blending, more than half would repeat: there are only 60 steps a second.
  expect(repeats(await runFrames(page, 24))).toBe(0);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  // The picture settles with the first step that finds the game paused.
  await runFrames(page, 3);
  expect(repeats(await runFrames(page, 12))).toBe(11);
});
