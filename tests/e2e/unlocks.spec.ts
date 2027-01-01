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

test('the Grave sickle is bought, which picks the Reaper and lets gates offer it', async ({
  page,
  isMobile,
}) => {
  const { unlocks, back } = buttons(page);
  const buy = page.getByRole('button', { name: 'Buy Grave sickle for 2,000 bones' });
  const canvas = page.locator('canvas');
  await visitWith(page, beaten(2_500));
  await press(page, unlocks, isMobile);
  const weapons = page.getByRole('list', { name: 'Weapons' });
  await expect(weapons).toHaveAccessibleDescription(
    'Each comes with a loadout, and gates can offer it.',
  );
  await expect(weapons).toContainText('Loadout: Reaper');
  await expect(weapons).toContainText('15% faster, gates 35% faster');

  await buy.scrollIntoViewIfNeeded();
  await press(page, buy, isMobile);
  await expect(page.locator('#unlock-news')).toHaveText(
    'Grave sickle bought. The Reaper is picked for your next run.',
  );
  await expect(weapons).toContainText('✓ Bought');
  // The run waiting behind the title has the sickle in its gates' pool.
  await expect(canvas).toHaveAttribute('data-setup-changes', 'weaponPool');

  await press(page, back, isMobile);
  const reaper = page.getByRole('radio', { name: /^Reaper/ });
  await expect(reaper).toBeChecked();
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.locator('#weapon-name')).toHaveText('Grave sickle');
  await expect(canvas).toHaveAttribute('data-setup-changes', 'weaponPool');

  await page.reload();
  await expect(reaper).toBeChecked();
  await expect(canvas).toHaveAttribute('data-setup-changes', 'weaponPool');

  await page.goto('./?seed=1');
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(canvas).toHaveAttribute('data-setup-changes', '');
});

test('the Funeral bell is bought, which picks the Sexton', async ({ page, isMobile }) => {
  const { unlocks, back } = buttons(page);
  const buy = page.getByRole('button', { name: 'Buy Funeral bell for 2,500 bones' });
  const canvas = page.locator('canvas');
  await visitWith(page, beaten(2_500));
  await press(page, unlocks, isMobile);
  const weapons = page.getByRole('list', { name: 'Weapons' });
  await expect(weapons).toContainText('Loadout: Sexton');

  await buy.scrollIntoViewIfNeeded();
  await press(page, buy, isMobile);
  await expect(page.locator('#unlock-news')).toHaveText(
    'Funeral bell bought. The Sexton is picked for your next run.',
  );
  await expect(canvas).toHaveAttribute('data-setup-changes', 'weaponPool');

  await press(page, back, isMobile);
  await expect(page.getByRole('radio', { name: /^Sexton/ })).toBeChecked();
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.locator('#weapon-name')).toHaveText('Funeral bell');
});

test('the Bone sling is bought, which picks the Jester', async ({ page, isMobile }) => {
  const { unlocks, back } = buttons(page);
  const buy = page.getByRole('button', { name: 'Buy Bone sling for 2,000 bones' });
  const canvas = page.locator('canvas');
  await visitWith(page, beaten(2_000));
  await press(page, unlocks, isMobile);
  const weapons = page.getByRole('list', { name: 'Weapons' });
  await expect(weapons).toContainText('Loadout: Jester');

  await buy.scrollIntoViewIfNeeded();
  await press(page, buy, isMobile);
  await expect(page.locator('#unlock-news')).toHaveText(
    'Bone sling bought. The Jester is picked for your next run.',
  );
  await expect(canvas).toHaveAttribute('data-setup-changes', 'weaponPool');

  await press(page, back, isMobile);
  await expect(page.getByRole('radio', { name: /^Jester/ })).toBeChecked();
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(page.locator('#weapon-name')).toHaveText('Bone sling');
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

test('relics are bought, carried, put down, kept and taken into a run', async ({
  page,
  isMobile,
}) => {
  const { unlocks, back } = buttons(page);
  const carry = (name: string) => page.getByRole('button', { name: `Carry ${name}` });
  const news = page.locator('#unlock-news');
  const buy = async (name: string, price: string) =>
    press(page, page.getByRole('button', { name: `Buy ${name} for ${price} bones` }), isMobile);
  await visitWith(page, beaten(10_000));
  await press(page, unlocks, isMobile);
  await expect(page.locator('#unlock-list')).toContainText('Carry one into each run.');

  await buy('Hollow bones', '1,200');
  await expect(carry('Hollow bones')).toHaveAttribute('aria-pressed', 'true');
  await expect(news).toHaveText('Hollow bones bought and carried.');

  // One slot: the second relic bought puts the first down.
  await buy('Faint call', '1,500');
  await expect(news).toHaveText('Faint call bought and carried. Hollow bones put down.');
  await expect(carry('Hollow bones')).toHaveAttribute('aria-pressed', 'false');

  await press(page, carry('Hollow bones'), isMobile);
  await expect(carry('Hollow bones')).toBeFocused();
  await expect(news).toHaveText('Hollow bones carried. Faint call put down.');

  await buy('Second relic', '3,000');
  await expect(page.locator('#unlock-list')).toContainText('Carry two into each run.');
  await expect(carry('Faint call')).toHaveAttribute('aria-pressed', 'false');
  // Scrolled down to it and redrawn, the list stays where it was.
  await carry('Faint call').scrollIntoViewIfNeeded();
  const scrolled = () => page.locator('#unlock-list').evaluate((list) => list.scrollTop);
  const before = await scrolled();
  await press(page, carry('Faint call'), isMobile);
  await expect(carry('Faint call')).toHaveAttribute('aria-pressed', 'true');
  expect(await scrolled()).toBe(before);

  await press(page, back, isMobile);
  await page.reload();
  const carrying = 'Carrying Hollow bones and Faint call.';
  await expect(page.getByRole('dialog')).toContainText(`4,300 bones. ${carrying}`);
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toContainText(carrying);
  // Not only said: the run was given both relics' numbers.
  await expect(page.locator('canvas')).toHaveAttribute(
    'data-setup-changes',
    'gruntsPerCall splitlingCount splitterHealthFactor summonerHealthFactor',
  );

  await page.goto('./?seed=1');
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(page.getByRole('dialog')).not.toContainText('Carrying');
  await expect(page.locator('canvas')).toHaveAttribute('data-setup-changes', '');
});

test('the Thin veil is bought, carried and taken into a run', async ({
  page,
  isMobile,
}) => {
  const { unlocks, back } = buttons(page);
  const buy = page.getByRole('button', { name: 'Buy Thin veil for 1,500 bones' });
  const canvas = page.locator('canvas');
  await visitWith(page, beaten(2_000));
  await press(page, unlocks, isMobile);

  await buy.scrollIntoViewIfNeeded();
  await press(page, buy, isMobile);
  const news = page.locator('#unlock-news');
  await expect(news).toHaveText('Thin veil bought and carried.');
  await expect(page.getByRole('button', { name: 'Carry Thin veil' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await press(page, back, isMobile);
  await page.reload();
  const title = page.getByRole('dialog');
  await expect(title).toContainText('500 bones. Carrying Thin veil.');
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await expect(canvas).toHaveAttribute('data-setup-changes', 'gatePassShare');
});

test('a double tap on Buy does not put the relic straight down', async ({ page, isMobile }) => {
  await visitWith(page, beaten(2_000));
  await press(page, buttons(page).unlocks, isMobile);
  await settle(page);
  const buy = page.getByRole('button', { name: 'Buy Hollow bones for 1,200 bones' });
  await buy.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await buy.boundingBox())!;
  const middle = [x + width / 2, y + height / 2] as const;

  for (let tap = 0; tap < 2; tap += 1) {
    await (isMobile ? page.touchscreen.tap(...middle) : page.mouse.click(...middle));
  }

  const carry = page.getByRole('button', { name: 'Carry Hollow bones' });
  await expect(carry).toHaveAttribute('aria-pressed', 'true');
  // Once settled, the button does its work.
  await settle(page);
  await carry.click();
  await expect(carry).toHaveAttribute('aria-pressed', 'false');
});

test('a vow is bought, on at once, put down, taken again, kept and sworn to the run', async ({
  page,
  isMobile,
}) => {
  const { unlocks, back } = buttons(page);
  const take = page.getByRole('button', { name: 'Take Restless dead' });
  const news = page.locator('#unlock-news');
  const changes = () => expect(page.locator('canvas'));
  const restless = 'gruntHealthFactor gruntSpeedFactor gruntWeaveWidth';
  await visitWith(page, beaten(5_000));
  await press(page, unlocks, isMobile);
  await expect(page.locator('#unlock-list')).toContainText(
    'Each makes runs harder and pays a quarter more bones.',
  );

  const buy = page.getByRole('button', { name: 'Buy Restless dead for 1,000 bones' });
  await press(page, buy, isMobile);
  await expect(take).toHaveAttribute('aria-pressed', 'true');
  await expect(take).toHaveText('✓ Taken');
  await expect(news).toHaveText('Restless dead bought and taken.');
  // The run waiting behind the title has taken it up already.
  await changes().toHaveAttribute('data-setup-changes', restless);

  await press(page, take, isMobile);
  await expect(take).toHaveAttribute('aria-pressed', 'false');
  await expect(take).toHaveText('Take');
  await expect(take).toBeFocused();
  await expect(news).toHaveText('Restless dead put down.');
  await changes().toHaveAttribute('data-setup-changes', '');

  await press(page, take, isMobile);
  await expect(news).toHaveText('Restless dead taken.');
  await press(page, back, isMobile);
  await expect(page.getByRole('dialog')).toContainText('4,000 bones. Vow: Restless dead.');

  await page.reload();
  await expect(page.getByRole('dialog')).toContainText('Vow: Restless dead.');
  await settle(page);
  await page.getByRole('button', { name: 'Start run' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('dialog', { name: 'Paused' })).toContainText('Vow: Restless dead.');
  await changes().toHaveAttribute('data-setup-changes', restless);

  await page.goto('./?seed=1');
  await expect(page.getByRole('button', { name: 'Start run' })).toBeVisible();
  await expect(page.getByRole('dialog')).not.toContainText('Vow');
  await changes().toHaveAttribute('data-setup-changes', '');
});

test('a double tap on Buy does not put the vow straight down', async ({ page, isMobile }) => {
  await visitWith(page, beaten(2_000));
  await press(page, buttons(page).unlocks, isMobile);
  await settle(page);
  const buy = page.getByRole('button', { name: 'Buy Restless dead for 1,000 bones' });
  await buy.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await buy.boundingBox())!;
  const middle = [x + width / 2, y + height / 2] as const;

  for (let tap = 0; tap < 2; tap += 1) {
    await (isMobile ? page.touchscreen.tap(...middle) : page.mouse.click(...middle));
  }

  await expect(page.getByRole('button', { name: 'Take Restless dead' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a run under a vow saves a quarter more bones, and says so', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    window.localStorage.setItem('ossuary-run:vows', '{"version":1,"vows":["restlessDead"]}');
  });
  const progress = { version: 1, bones: 100, hasBeatenKing: true, unlocked: ['restlessDead'] };
  await visitWith(page, JSON.stringify(progress));
  await page.getByRole('button', { name: 'Start run' }).click();
  await playToGameOver(page);

  // The count in the run is of the bones gathered, with nothing added.
  const gathered = Number((await page.locator('#bones').textContent())!.replace(/,/g, ''));
  const extra = Math.floor(gathered * 0.25);
  const total = 100 + gathered + extra;
  expect(extra).toBeGreaterThan(0);
  await expect(page.locator('#panel-bones')).toContainText(
    `${gathered.toLocaleString('en-US')} bones gathered, ${extra.toLocaleString('en-US')} ` +
      `more for vows, ${total.toLocaleString('en-US')} saved. Vow: Restless dead.`,
  );
  const stored = await page.evaluate((key) => window.localStorage.getItem(key), KEY);
  expect(JSON.parse(stored!).bones).toBe(total);
});

test('the unlock screen shows relics and vows taken in another tab', async ({ page, isMobile }) => {
  const unlocked = ['hollowBones', 'restlessDead'];
  const progress = { version: 1, bones: 0, hasBeatenKing: true, unlocked };
  await visitWith(page, JSON.stringify(progress));
  await page.evaluate(() => {
    window.localStorage.setItem('ossuary-run:relics', '{"version":1,"relics":["hollowBones"]}');
    window.localStorage.setItem('ossuary-run:vows', '{"version":1,"vows":["restlessDead"]}');
  });
  await press(page, buttons(page).unlocks, isMobile);

  for (const name of ['Carry Hollow bones', 'Take Restless dead']) {
    await expect(page.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  }
});

/** Everything bought, the pair with the longest names carried and both vows on. */
async function visitWithEverything(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'ossuary-run:relics',
      '{"version":1,"relics":["crackedShields","secondBreath"]}',
    );
    window.localStorage.setItem(
      'ossuary-run:vows',
      '{"version":1,"vows":["restlessDead","crownedInRage"]}',
    );
    window.localStorage.setItem(
      'ossuary-run:best-scores',
      '{"version":1,"mostKills":12345,"fastestWinSeconds":3599}',
    );
  });
  const bought = [
    'lancer',
    'stormcaller',
    'graveSickle',
    'funeralBell',
    'boneSling',
    'crackedShields',
    'hollowBones',
    'faintCall',
    'firstRites',
    'secondBreath',
    'thinVeil',
    'secondRelic',
    'restlessDead',
    'crownedInRage',
  ];
  await visitWith(
    page,
    JSON.stringify({ version: 1, bones: 999_999, hasBeatenKing: true, unlocked: bought }),
  );
}

/**
 * Scrolls every row of the unlock list into view in turn, then both ends, and
 * checks each time that nothing is cut off, leaves the screen sideways or lies
 * under the mute button, and that Back is on the screen with nothing over it.
 */
async function expectListToScrollWell(page: Page): Promise<void> {
  const problems = await page.locator('#unlock-list').evaluate((list) => {
    const found: string[] = [];
    const back = document.getElementById('back-button')!;
    const sound = document.getElementById('sound')!.getBoundingClientRect();
    const overlaps = (a: DOMRect, b: DOMRect) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

    const check = (when: string) => {
      const box = back.getBoundingClientRect();
      const middle = [box.left + box.width / 2, box.top + box.height / 2] as const;
      if (box.bottom > window.innerHeight || document.elementFromPoint(...middle) !== back) {
        found.push(`${when}: Back is out of reach`);
      }
      const view = list.getBoundingClientRect();
      if (overlaps(view, sound) || overlaps(view, box) || view.left < 0) {
        found.push(`${when}: the list is misplaced`);
      }
      for (const text of document.querySelectorAll('#panel-title, #panel-message')) {
        if (overlaps(text.getBoundingClientRect(), sound)) {
          found.push(`${when}: words under the mute button`);
        }
      }
      if (list.scrollWidth > list.clientWidth) {
        found.push(`${when}: scrolls sideways`);
      }
    };

    const rows = [...list.querySelectorAll('.unlock')];
    for (const row of rows) {
      row.scrollIntoView({ block: 'nearest' });
      const box = row.getBoundingClientRect();
      const view = list.getBoundingClientRect();
      // Half a pixel of give, for rounding.
      if (box.top < view.top - 0.5 || box.bottom > view.bottom + 0.5) {
        found.push(`${row.textContent}: cannot be seen whole`);
      }
      check(row.textContent!);
    }
    list.scrollTop = 0;
    check('top');
    list.scrollTop = list.scrollHeight;
    check('end');
    // Clear of the fade at the foot.
    const fade = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const lastRow = rows.at(-1)!.getBoundingClientRect();
    if (lastRow.bottom > list.getBoundingClientRect().bottom - fade) {
      found.push('the last row is faded');
    }
    for (const part of list.querySelectorAll('button')) {
      if (part.getBoundingClientRect().height < 44) {
        found.push('a button is too low');
      }
    }
    for (const part of list.querySelectorAll('h3, p, b, span, button')) {
      if (parseFloat(getComputedStyle(part).fontSize) < 13) {
        found.push('text is too small');
      }
    }
    return found;
  });

  expect(problems).toEqual([]);
}

for (const [width, height] of PHONE_SIZES) {
  test(`the panels and the unlock list fit ${width}x${height}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone sizes');
    await page.setViewportSize({ width, height });
    await visitWithEverything(page);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole('dialog')).toContainText('Under both vows.');
    await expectToFit(page, width, height);

    await buttons(page).unlocks.click();
    await expect(page.locator('#unlock-list')).toContainText('✓ Carried');
    await expect(page.locator('#unlock-list')).toContainText('✓ Taken');
    await expectListToScrollWell(page);

    // With nothing owned there are prices and what is missing to fit as well.
    await page.evaluate(
      ([key, value]) => window.localStorage.setItem(key!, value!),
      [KEY, beaten(900)],
    );
    await page.reload();
    await buttons(page).unlocks.click();
    await expect(page.locator('#unlock-list')).toContainText('1,600 more bones needed');
    await expectListToScrollWell(page);
  });
}

// Playing to the end is slow, so only the tightest screens get the end panel.
for (const [width, height] of [
  [320, 568],
  [568, 320],
] as const) {
  test(`the game over panel fits ${width}x${height} with relics and vows`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone sizes');
    await page.setViewportSize({ width, height });
    await page.clock.install();
    await visitWithEverything(page);
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: 'Start run' }).click();
    await playToGameOver(page);

    await expect(page.getByRole('dialog')).toContainText('more for vows');
    await expect(page.getByRole('dialog')).toContainText('Under both vows.');
    await expectToFit(page, width, height);
  });
}
