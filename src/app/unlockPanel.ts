/**
 * The list on the unlock screen: under "Loadouts", "Weapons", "Relics" and
 * "Vows", a row for each thing for sale. A row has a buy button until the thing
 * is owned; an owned relic then has a button to carry it or put it down, and an
 * owned vow one to take it or put it down. What the rows and the news say is pure
 * and unit tested; `createUnlockList` puts them on the page. The panel
 * around the list (title, bones to spend, Back) is panel.ts's, and src/main.ts
 * does the buying and remembering.
 *
 *   Progress + RunChoices --toUnlockRows--> UnlockRow[] --createUnlockList--> #unlock-list
 *       ^                                                                       | press
 *       +--------------- buy, toggleRelic, toggleVow (src/main.ts) <------------+
 */
import { LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { RELICS, type RelicKind } from '../rules/relics';
import { VOWS, type VowKind } from '../rules/vows';
import { createDetails, createElement, createPicture, spaced } from './loadoutParts';
import { countOf } from './panelText';
import type { Progress } from './progress';
import type { RunChoices } from './runChoices';
import { relicSlots, UNLOCKS, type UnlockKind } from './unlocks';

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

/** What every row has. */
interface RowBase {
  kind: UnlockKind;
  name: string;
  offer: UnlockOffer;
}

/** One row of the list; `sort` says which kind of thing it sells. */
export type UnlockRow = RowBase &
  (
    | {
        sort: 'Loadout';
        /** Whose weapon, perk and drawback the row shows. */
        loadout: LoadoutKind;
      }
    | {
        sort: 'Weapon';
        /** The loadout that comes with the weapon, whose words the row shows. */
        loadout: LoadoutKind;
      }
    | {
        sort: 'Relic';
        relic: RelicKind;
        /** What the relic does, in a few words. */
        effect: string;
        /** True if it goes into the next run; only an owned one can. */
        isCarried: boolean;
      }
    | {
        sort: 'Slot';
        effect: string;
      }
    | {
        sort: 'Vow';
        vow: VowKind;
        /** What the vow does, in a few words. */
        effect: string;
        /** True if it is on for the next run; only an owned one can be. */
        isTaken: boolean;
      }
  );

/** The line under the Vows heading: what every vow costs and pays. */
export const VOWS_LINE = 'Each makes runs harder and pays a quarter more bones.';

/** The line under the Weapons heading: what buying a weapon brings. */
export const WEAPONS_LINE = 'Each comes with a loadout, and gates can offer it.';

/** What the second slot does, in the words of a relic's effect. */
const SLOT_EFFECT = 'Carry two relics instead of one';

/** The offer for one thing: owned, or its price and how far off that is. */
function toOffer(kind: UnlockKind, progress: Readonly<Progress>): UnlockOffer {
  const { name, price } = UNLOCKS[kind];
  if (progress.unlocked.includes(kind)) {
    return { isOwned: true };
  }

  const short = price - progress.bones;
  return {
    isOwned: false,
    label: `Buy for ${countOf(price, 'bone')}`,
    accessibleName: `Buy ${name} for ${countOf(price, 'bone')}`,
    missing:
      short > 0
        ? `${short.toLocaleString('en-US')} more ${short === 1 ? 'bone' : 'bones'} needed`
        : '',
  };
}

/**
 * The rows for what has been saved, bought and carried, in the order of
 * UNLOCKS. `choices` holds what may really be carried and taken (see
 * `allowedCarried` and `allowedVows`).
 */
export function toUnlockRows(
  progress: Readonly<Progress>,
  choices: Readonly<RunChoices>,
): UnlockRow[] {
  return (Object.keys(UNLOCKS) as UnlockKind[]).map((kind): UnlockRow => {
    const unlock = UNLOCKS[kind];
    const base = { kind, name: unlock.name, offer: toOffer(kind, progress) };

    switch (unlock.sort) {
      case 'Loadout':
        return { ...base, sort: 'Loadout', loadout: unlock.loadout };
      case 'Weapon':
        return { ...base, sort: 'Weapon', loadout: unlock.loadout };
      case 'Relic':
        return {
          ...base,
          sort: 'Relic',
          relic: unlock.relic,
          effect: RELICS[unlock.relic].effect,
          isCarried: choices.relics.includes(unlock.relic),
        };
      case 'Slot':
        return { ...base, sort: 'Slot', effect: SLOT_EFFECT };
      case 'Vow':
        return {
          ...base,
          sort: 'Vow',
          vow: unlock.vow,
          effect: VOWS[unlock.vow].effect,
          isTaken: choices.vows.includes(unlock.vow),
        };
    }
  });
}

/** The line under the Relics heading: how many go into a run. */
export function carryLineOf(progress: Readonly<Progress>): string {
  return `Carry ${relicSlots(progress.unlocked) === 1 ? 'one' : 'two'} into each run.`;
}

/**
 * " X put down." for each relic that was carried before and no longer is, so
 * that nobody loses one unawares when a full slot makes room.
 */
function putDownNewsOf(before: readonly RelicKind[], after: readonly RelicKind[]): string {
  return before
    .filter((relic) => !after.includes(relic))
    .map((relic) => ` ${RELICS[relic].name} put down.`)
    .join('');
}

/** What is said aloud after a relic was picked up or put down. */
export function carryNewsOf(
  relic: RelicKind,
  before: readonly RelicKind[],
  after: readonly RelicKind[],
): string {
  const picked = after.includes(relic) ? `${RELICS[relic].name} carried.` : '';

  return `${picked}${putDownNewsOf(before, after)}`.trim();
}

/** What is said aloud after a vow was taken or put down. */
export function vowNewsOf(vow: VowKind, isTaken: boolean): string {
  return `${VOWS[vow].name} ${isTaken ? 'taken' : 'put down'}.`;
}

/**
 * What is said aloud after a buy button was pressed. `progress` is what stands
 * after it: another tab may have spent the bones first, and then it says so.
 * `before` and `after` are what was carried, since a bought relic is carried at
 * once and may put another down. A bought vow is taken at once.
 */
export function buyNewsOf(
  kind: UnlockKind,
  progress: Readonly<Progress>,
  before: readonly RelicKind[] = [],
  after: readonly RelicKind[] = [],
): string {
  const unlock = UNLOCKS[kind];
  const { name } = unlock;
  if (!progress.unlocked.includes(kind)) {
    return `${name} not bought: only ${countOf(progress.bones, 'bone')} left.`;
  }

  switch (unlock.sort) {
    case 'Loadout':
      return `${name} bought, and picked for your next run.`;
    case 'Weapon':
      return `${name} bought. The ${LOADOUTS[unlock.loadout].name} is picked for your next run.`;
    case 'Relic':
      return `${name} bought and carried.${putDownNewsOf(before, after)}`;
    case 'Slot':
      return `${name} bought. You can now carry two relics.`;
    case 'Vow':
      return `${name} bought and taken.`;
  }
}

/** What the list calls when its buttons are pressed; src/main.ts gives these. */
export interface UnlockActions {
  buy: (kind: UnlockKind) => void;
  /** Picks up an owned relic, or puts it down. */
  toggle: (relic: RelicKind) => void;
  /** Takes an owned vow, or puts it down. */
  toggleVow: (vow: VowKind) => void;
}

/**
 * A button of a row, tagged with its row so that `show` can give it the focus
 * again. It acts on `click` only, never as a finger lifts (see
 * flowListeners.ts): a press must happen once, and only when meant, and a swipe
 * that starts on a button scrolls without pressing it.
 */
function createButton(kind: UnlockKind, words: string, accessibleName: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = words;
  button.dataset['unlock'] = kind;
  button.setAttribute('aria-label', accessibleName);
  return button;
}

/**
 * The button of an owned relic or vow, which switches it on or off. Its name
 * stays the same, and `aria-pressed` says which way it is.
 */
function createToggle(
  kind: UnlockKind,
  words: string,
  accessibleName: string,
  isOn: boolean,
  toggle: () => void,
): HTMLButtonElement {
  const button = createButton(kind, words, accessibleName);
  button.setAttribute('aria-pressed', String(isOn));
  button.addEventListener('click', toggle);
  return button;
}

/** The end of a row: buy, carry or take, or that it is owned. */
function createOffer(row: UnlockRow, actions: UnlockActions): HTMLElement {
  const foot = createElement('div', 'unlock-offer');
  const { offer } = row;

  if (offer.isOwned) {
    switch (row.sort) {
      case 'Relic':
        foot.append(
          createToggle(
            row.kind,
            row.isCarried ? '✓ Carried' : 'Carry',
            `Carry ${row.name}`,
            row.isCarried,
            () => actions.toggle(row.relic),
          ),
        );
        break;
      case 'Vow':
        foot.append(
          createToggle(
            row.kind,
            row.isTaken ? '✓ Taken' : 'Take',
            `Take ${row.name}`,
            row.isTaken,
            () => actions.toggleVow(row.vow),
          ),
        );
        break;
      default:
        foot.append(createElement('span', 'unlock-owned', '✓ Bought'));
    }
    return foot;
  }

  const button = createButton(row.kind, offer.label, offer.accessibleName);
  foot.append(button);

  if (offer.missing) {
    // `aria-disabled`, not `disabled`, so that it can still be focused and read.
    button.setAttribute('aria-disabled', 'true');
    const missing = createElement('span', 'unlock-missing', offer.missing);
    missing.id = `unlock-missing-${row.kind}`;
    button.setAttribute('aria-describedby', missing.id);
    foot.append(missing);
  } else {
    button.addEventListener('click', () => actions.buy(row.kind));
  }
  return foot;
}

/**
 * The words of a weapon's row: the loadout it comes with, by name, with that
 * loadout's perk and drawback. The weapon is the row's own name and picture.
 */
function createComesWith(kind: LoadoutKind): HTMLElement[] {
  const [, perk, drawback] = createDetails(kind);
  const loadout = createElement('span', 'loadout-weapon', `Loadout: ${LOADOUTS[kind].name}`);

  return [loadout, perk!, drawback!];
}

/**
 * One row. A loadout, or a weapon with its loadout, shows the weapon's picture
 * and words with the offer below; a relic, the slot or a vow, which have less to
 * say, keep the offer beside the words.
 */
function createRow(row: UnlockRow, actions: UnlockActions): HTMLElement {
  const name = createElement('b', 'loadout-name', row.name);
  const words = createElement('span', 'loadout-words');
  const item = createElement('li', 'unlock');

  if (row.sort === 'Loadout' || row.sort === 'Weapon') {
    const details = row.sort === 'Loadout' ? createDetails : createComesWith;

    words.append(...spaced([name, ...details(row.loadout)]));
    item.append(createPicture(LOADOUTS[row.loadout].weapon), words);
  } else {
    item.classList.add('unlock-compact');
    const isOn =
      (row.sort === 'Relic' && row.isCarried) || (row.sort === 'Vow' && row.isTaken);
    item.classList.toggle('is-on', isOn);
    words.append(...spaced([name, createElement('span', 'unlock-effect', row.effect)]));
    item.append(words);
  }

  item.append(createOffer(row, actions));
  return item;
}

/** A heading with its rows, which it names for screen readers. */
function createSection(
  title: string,
  rows: readonly UnlockRow[],
  actions: UnlockActions,
  note = '',
): HTMLElement[] {
  const heading = createElement('h3', 'unlock-heading', title);
  heading.id = `unlock-heading-${title.toLowerCase()}`;
  const list = createElement('ul', 'unlock-rows');
  list.setAttribute('aria-labelledby', heading.id);
  list.append(...rows.map((row) => createRow(row, actions)));

  if (!note) {
    return [heading, list];
  }

  const line = createElement('p', 'unlock-note', note);
  line.id = `unlock-note-${title.toLowerCase()}`;
  list.setAttribute('aria-describedby', line.id);
  return [heading, line, list];
}

/** What src/main.ts can ask of the list. */
export interface UnlockList {
  /**
   * Draws the rows afresh, keeping the place scrolled to. `focused` names a row
   * whose button is to have the focus, as the one pressed has been replaced.
   */
  show(progress: Readonly<Progress>, choices: Readonly<RunChoices>, focused?: UnlockKind): void;
  /** Scrolls back to the top, for when the screen is opened. */
  rewind(): void;
}

/**
 * The list that fills the page's `#unlock-list`, which is what scrolls when it
 * is longer than the screen. Made once by src/main.ts, which calls `show` as the
 * screen opens and after each press.
 */
export function createUnlockList(list: HTMLElement, actions: UnlockActions): UnlockList {
  return {
    show(progress, choices, focused) {
      const scrolled = list.scrollTop;
      const rows = toUnlockRows(progress, choices);
      // The slot is about relics, so it goes with them.
      const loadouts = rows.filter((row) => row.sort === 'Loadout');
      const weapons = rows.filter((row) => row.sort === 'Weapon');
      const relics = rows.filter((row) => row.sort === 'Relic' || row.sort === 'Slot');
      const vows = rows.filter((row) => row.sort === 'Vow');
      list.replaceChildren(
        ...createSection('Loadouts', loadouts, actions),
        ...createSection('Weapons', weapons, actions, WEAPONS_LINE),
        ...createSection('Relics', relics, actions, carryLineOf(progress)),
        ...createSection('Vows', vows, actions, VOWS_LINE),
      );
      list.scrollTop = scrolled;
      if (focused) {
        list
          .querySelector<HTMLElement>(`[data-unlock="${focused}"]`)
          ?.focus({ preventScroll: true });
      }
    },
    rewind() {
      list.scrollTop = 0;
    },
  };
}
