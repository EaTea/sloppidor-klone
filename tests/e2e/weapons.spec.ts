import { expect, test } from '@playwright/test';
import { startRun } from './helpers';

/** The name shown for each weapon that the address can ask for. */
const WEAPONS = [
  ['crossbow', 'Crossbow'],
  ['scattergun', 'Scattergun'],
  ['lance', 'Lance'],
  ['fireFlask', 'Fire flask'],
  ['chainBolt', 'Chain bolt'],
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
