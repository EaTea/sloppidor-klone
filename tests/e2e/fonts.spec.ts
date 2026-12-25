/** The game's letters and icons come with the site: nothing is fetched elsewhere. */
import { expect, test } from '@playwright/test';
import { startRun } from './helpers';

test('the fonts and icons load from the site itself', async ({ page, baseURL }) => {
  const outside: string[] = [];
  const failed: string[] = [];
  const fonts: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    // A `data:` address is in the page already and asks no one for anything.
    if (!url.startsWith('data:') && !url.startsWith(baseURL!)) {
      outside.push(url);
    }
  });
  page.on('response', (response) => {
    if (!response.ok()) {
      failed.push(response.url());
    }
    if (response.url().endsWith('.woff2')) {
      fonts.push(response.url());
    }
  });

  await startRun(page, '?seed=1&boss=bulwark');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter((face) => face.status === 'loaded')
      .map((face) => `${face.family.replaceAll('"', '')} ${face.weight}`)
      .sort(),
  );

  expect(loaded).toEqual(['Grenze 500', 'Grenze 700', 'Grenze Gotisch 700']);
  expect(fonts).toHaveLength(3);
  for (const file of ['favicon.svg', 'apple-touch-icon.png', 'licences/grenze-OFL.txt']) {
    expect((await page.request.get(`./${file}`)).ok()).toBe(true);
  }
  expect(outside).toEqual([]);
  expect(failed).toEqual([]);
});
