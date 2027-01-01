import { expect, test } from '@playwright/test';
import { startRun } from './helpers';

/** The name shown for each weapon that the address can ask for. */
const WEAPONS = [
  ['crossbow', 'Crossbow'],
  ['scattergun', 'Scattergun'],
  ['lance', 'Lance'],
  ['fireFlask', 'Fire flask'],
  ['chainBolt', 'Chain bolt'],
  ['graveSickle', 'Grave sickle'],
  ['funeralBell', 'Funeral bell'],
  ['boneSling', 'Bone sling'],
] as const;

for (const [kind, name] of WEAPONS) {
  test(`a run with the ${name} gets kills without errors`, async ({ page, isMobile }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') {
        problems.push(message.text());
      }
    });
    // The narrowest phone, where the longest names and labels must still fit.
    if (isMobile) {
      await page.setViewportSize({ width: 360, height: 780 });
    }
    await startRun(page, `?seed=1&weapon=${kind}`);

    await expect(page.locator('#weapon-name')).toHaveText(name);
    await expect(page.locator('#kills')).not.toHaveText('0', { timeout: 20_000 });

    const lines = await page.locator('.stats p').evaluateAll((items) =>
      items.map((item) => ({
        ...item.getBoundingClientRect().toJSON(),
        fontSize: parseFloat(getComputedStyle(item).fontSize),
        screen: window.innerWidth,
      })),
    );
    expect(new Set(lines.map((line) => line.top)).size).toBe(1);
    expect(lines[0]!.left).toBeGreaterThanOrEqual(0);
    expect(lines.at(-1)!.right).toBeLessThanOrEqual(lines[0]!.screen);
    expect(Math.min(...lines.map((line) => line.fontSize))).toBeGreaterThanOrEqual(13);
    expect(problems).toEqual([]);
  });
}

/**
 * With seed 14 the fourth pair of gates, sent at 40 s of game time, offers the
 * lance on the right, and a hero who stays in the middle lives to take it.
 */
test('taking a weapon gate changes the weapon shown', async ({ page }) => {
  // The page's clock is run by hand, so as not to wait three quarters of a minute.
  test.setTimeout(90_000);
  await page.clock.install();
  await startRun(page, '?seed=14');
  await expect(page.locator('#weapon-name')).toHaveText('Crossbow');

  await page.clock.runFor(43_000);
  await expect(page.locator('#weapon-name')).toHaveText('Crossbow');
  await page.clock.runFor(3_000);

  await expect(page.locator('#weapon-name')).toHaveText('Lance');
});
