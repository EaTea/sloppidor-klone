/**
 * The list on the unlock screen: a row for each loadout for sale, with its buy
 * button. Relics and the second slot are not shown yet. What the rows say is pure and unit tested; `createUnlockList` puts
 * them on the page. The panel around them (title, bones to spend, Back) is
 * panel.ts's, and src/main.ts does the buying.
 *
 *   Progress --toUnlockRows--> UnlockRow[] --createUnlockList--> #unlock-list
 *       ^                                                          | press
 *       +----------------- buy (src/main.ts) <---------------------+
 */
import { LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { createDetails, createElement, createPicture, spaced } from './loadoutParts';
import { countOf } from './panelText';
import type { Progress } from './progress';
import { UNLOCKS, type UnlockKind } from './unlocks';

/** What a row offers: the thing is owned, or has a price that may be out of reach. */
export type UnlockOffer =
  | { isOwned: true }
  | {
      isOwned: false;
      /** The buy button's words. */
      label: string;
      /** The same, naming what is bought, for those who hear only the button. */
      accessibleName: string;
      /** How many more bones are needed, in words; empty if it can be bought. */
      missing: string;
    };

/** One row of the list. */
export interface UnlockRow {
  kind: UnlockKind;
  name: string;
  /** Whose weapon, perk and drawback the row shows. */
  loadout: LoadoutKind;
  offer: UnlockOffer;
}

/** The rows for what has been saved and bought, in the order loadouts are sold. */
export function toUnlockRows(progress: Readonly<Progress>): UnlockRow[] {
  return (Object.keys(UNLOCKS) as UnlockKind[]).flatMap((kind) => {
    const unlock = UNLOCKS[kind];
    if (unlock.sort !== 'Loadout') {
      return [];
    }

    const { name, price, loadout } = unlock;
    if (progress.unlocked.includes(kind)) {
      return { kind, name, loadout, offer: { isOwned: true } };
    }

    const short = price - progress.bones;
    return {
      kind,
      name,
      loadout,
      offer: {
        isOwned: false,
        label: `Buy for ${countOf(price, 'bone')}`,
        accessibleName: `Buy ${name} for ${countOf(price, 'bone')}`,
        missing:
          short > 0
            ? `${short.toLocaleString('en-US')} more ${short === 1 ? 'bone' : 'bones'} needed`
            : '',
      },
    };
  });
}

/**
 * What is said aloud after a buy button was pressed. `progress` is what stands
 * after it: another tab may have spent the bones first, and then it says so.
 */
export function buyNewsOf(kind: UnlockKind, progress: Readonly<Progress>): string {
  const { name } = UNLOCKS[kind];

  return progress.unlocked.includes(kind)
    ? `${name} bought, and picked for your next run.`
    : `${name} not bought: only ${countOf(progress.bones, 'bone')} left.`;
}

/**
 * The foot of a row: the buy button, or that it is owned. The button acts on
 * `click` only, never as a finger lifts (see flowListeners.ts): buying must
 * happen once, and only when meant.
 */
function createOffer(row: UnlockRow, buy: (kind: UnlockKind) => void): HTMLElement {
  const foot = createElement('div', 'unlock-offer');
  const { offer } = row;
  if (offer.isOwned) {
    foot.append(createElement('span', 'unlock-owned', '✓ Bought'));
    return foot;
  }

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = offer.label;
  button.setAttribute('aria-label', offer.accessibleName);
  foot.append(button);

  if (offer.missing) {
    // `aria-disabled`, not `disabled`, so that it can still be focused and read.
    button.setAttribute('aria-disabled', 'true');
    const missing = createElement('span', 'unlock-missing', offer.missing);
    missing.id = `unlock-missing-${row.kind}`;
    button.setAttribute('aria-describedby', missing.id);
    foot.append(missing);
  } else {
    button.addEventListener('click', () => buy(row.kind));
  }
  return foot;
}

/** One row: the weapon's picture, the loadout's words and the offer. */
function createRow(row: UnlockRow, buy: (kind: UnlockKind) => void): HTMLElement {
  const words = createElement('span', 'loadout-words');
  words.append(
    ...spaced([createElement('b', 'loadout-name', row.name), ...createDetails(row.loadout)]),
  );

  const item = createElement('li', 'unlock');
  item.append(createPicture(LOADOUTS[row.loadout].weapon), words, createOffer(row, buy));
  return item;
}

/**
 * The list that fills the page's `#unlock-list`, calling `buy` when a button
 * that can be afforded is pressed. Made once by src/main.ts, which calls `show`
 * as the screen opens and after each purchase.
 */
export function createUnlockList(
  list: HTMLElement,
  buy: (kind: UnlockKind) => void,
): { show(progress: Readonly<Progress>): void } {
  return {
    show(progress) {
      list.replaceChildren(...toUnlockRows(progress).map((row) => createRow(row, buy)));
    },
  };
}
