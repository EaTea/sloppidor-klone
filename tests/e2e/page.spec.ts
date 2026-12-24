import { expect, test, type Page } from '@playwright/test';

/**
 * Checks that the canvas covers the whole window, has a pixel buffer to match
 * (with the pixel ratio capped at 2), and is painted right into the far corner.
 * Used before and after resizing.
 */
async function expectCanvasToFillWindow(page: Page): Promise<void> {
  // Polled, because the canvas is redrawn shortly after a resize, not instantly.
  await expect
    .poll(() =>
      page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
        const bounds = canvas.getBoundingClientRect();
        const pixelRatio = Math.min(window.devicePixelRatio, 2);
        const cornerPixel = canvas
          .getContext('2d')!
          .getImageData(canvas.width - 1, canvas.height - 1, 1, 1).data;

        return {
          coversWindow:
            bounds.x === 0 &&
            bounds.y === 0 &&
            bounds.width === window.innerWidth &&
            bounds.height === window.innerHeight,
          bufferMatches:
            canvas.width === Math.round(bounds.width * pixelRatio) &&
            canvas.height === Math.round(bounds.height * pixelRatio),
          // An unpainted canvas is fully transparent.
          cornerIsPainted: cornerPixel[3] === 255,
        };
      }),
    )
    .toEqual({ coversWindow: true, bufferMatches: true, cornerIsPainted: true });
}

test('loads cleanly with a title and a window-filling canvas', async ({ page }) => {
  // Collect problems from before the page loads until the end of the test.
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text());
    }
  });

  await page.goto('./');

  await expect(page.getByRole('heading', { name: 'Ossuary Run' })).toBeVisible();
  await expectCanvasToFillWindow(page);

  // Turning a phone or dragging a window edge must keep the canvas full size.
  await page.setViewportSize({ width: 640, height: 360 });
  await expectCanvasToFillWindow(page);

  expect(problems).toEqual([]);
});
