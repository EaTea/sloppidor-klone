/**
 * The loadout choice on the title and game over panels: one native radio button
 * for each loadout that is open, so arrow keys, focus and screen readers work as
 * anywhere else. src/main.ts says which are open. Styled in styles/panel.css.
 *
 * The choices are laid out in one of two ways, by how many there are:
 *
 *   up to 3: cards                  more: small tiles, then the chosen one's words
 *   [name, weapon, perk, drawback]  [name] [name] [name] [name] ...
 *                                   weapon, perk, drawback
 *
 * Under the tiles, the words of every loadout lie on top of each other and only
 * the chosen one's can be seen. That keeps the block as tall as the longest, so
 * the panel does not jump as the choice changes. Each radio button is described
 * by its own words, which a screen reader reads even while they are unseen.
 */
import { drawWeaponIcon } from '../drawing/heldWeapons';
import { LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { WEAPONS, type WeaponKind } from '../rules/weapons';

/** The size of a weapon's picture on a card, in CSS pixels. */
const PICTURE_WIDTH = 64;
const PICTURE_HEIGHT = 36;

/** Sharp enough for any screen; the pictures are tiny and drawn once. */
const PICTURE_PIXEL_RATIO = 3;

/** More than this many loadouts and the cards become tiles, to fit a phone. */
const MOST_CARDS = 3;

/** An element with a class and, perhaps, words. */
function createElement(tag: string, className: string, words = ''): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = words;
  return element;
}

/**
 * The weapon on its side, as on a weapon gate. Drawn once and kept as an image,
 * so the game's canvas stays the only one on the page. The words beside it name
 * it, so it has no description of its own.
 */
function createPicture(weapon: WeaponKind): HTMLImageElement {
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE_WIDTH * PICTURE_PIXEL_RATIO;
  canvas.height = PICTURE_HEIGHT * PICTURE_PIXEL_RATIO;

  const picture = document.createElement('img');
  picture.className = 'loadout-picture';
  picture.alt = '';

  const context = canvas.getContext('2d');
  if (context) {
    context.scale(PICTURE_PIXEL_RATIO, PICTURE_PIXEL_RATIO);
    drawWeaponIcon(context, weapon, {
      x: PICTURE_WIDTH / 2,
      y: PICTURE_HEIGHT / 2,
      width: PICTURE_WIDTH - 8,
      height: PICTURE_HEIGHT - 8,
    });
    picture.src = canvas.toDataURL();
  }
  return picture;
}

/** The weapon, perk and drawback of a loadout, in words and colours. */
function createDetails(kind: LoadoutKind): HTMLElement[] {
  const loadout = LOADOUTS[kind];

  return [
    createElement('span', 'loadout-weapon', WEAPONS[loadout.weapon].name),
    createElement('span', 'loadout-perk', `+ ${loadout.perk}`),
    createElement('span', 'loadout-drawback', `− ${loadout.drawback}`),
  ];
}

/** Puts spaces between elements, so that a screen reader keeps their words apart. */
function spaced(elements: HTMLElement[]): (HTMLElement | string)[] {
  return elements.flatMap((element, index) => (index === 0 ? [element] : [' ', element]));
}

/**
 * One choice: a label around its radio button, so all of it can be pressed.
 * `words` are those shown beside or below the picture.
 */
function createChoice(
  kind: LoadoutKind,
  words: HTMLElement[],
  isChosen: boolean,
  choose: (kind: LoadoutKind) => void,
): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = 'loadout';

  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'loadout';
  radio.value = kind;
  radio.checked = isChosen;
  radio.addEventListener('change', () => choose(kind));

  // A browser sends no click for a second finger while a steering thumb is still
  // down, so a finger is also acted on as it lifts (see flowListeners.ts).
  label.addEventListener('pointerup', (event) => {
    const under = document.elementFromPoint(event.clientX, event.clientY);
    if (event.pointerType === 'touch' && label.contains(under) && !radio.checked) {
      radio.checked = true;
      choose(kind);
    }
  });

  const text = createElement('span', 'loadout-words');
  text.append(...spaced(words));

  const card = createElement('span', 'loadout-card');
  card.append(createPicture(LOADOUTS[kind].weapon), text);
  label.append(radio, card);
  return label;
}

/** A card, which says everything about its loadout. */
function createCard(
  kind: LoadoutKind,
  isChosen: boolean,
  choose: (kind: LoadoutKind) => void,
): HTMLLabelElement {
  const name = createElement('b', 'loadout-name', LOADOUTS[kind].name);

  return createChoice(kind, [name, ...createDetails(kind)], isChosen, choose);
}

/** The tiles, and under them the words of the chosen loadout. */
function createTiles(
  kinds: readonly LoadoutKind[],
  chosen: LoadoutKind,
  choose: (kind: LoadoutKind) => void,
): HTMLElement[] {
  const tiles = createElement('div', 'loadout-tiles');
  const detailsBlock = createElement('div', 'loadout-details');

  const details = kinds.map((kind) => {
    const words = createElement('span', 'loadout-detail');
    words.id = `loadout-detail-${kind}`;
    words.classList.toggle('is-chosen', kind === chosen);
    words.append(...spaced(createDetails(kind)));
    return words;
  });
  detailsBlock.append(...details);

  const chooseAndDescribe = (picked: LoadoutKind): void => {
    for (const [index, words] of details.entries()) {
      words.classList.toggle('is-chosen', kinds[index] === picked);
    }
    choose(picked);
  };

  tiles.append(
    ...kinds.map((kind) => {
      const name = createElement('b', 'loadout-name', LOADOUTS[kind].name);
      const tile = createChoice(kind, [name], kind === chosen, chooseAndDescribe);
      tile.querySelector('input')?.setAttribute('aria-describedby', `loadout-detail-${kind}`);
      return tile;
    }),
  );

  return [tiles, detailsBlock];
}

/** What src/main.ts can ask of the picker. */
export interface LoadoutPicker {
  /**
   * Offers these loadouts, with `chosen` selected; whatever was shown before is
   * replaced. Called as the game starts, and again when more have been bought.
   */
  show(kinds: readonly LoadoutKind[], chosen: LoadoutKind): void;
}

/**
 * The picker that fills the page's `#loadout-cards`, calling `choose` whenever
 * the player picks another loadout. Made once by src/main.ts.
 */
export function createLoadoutPicker(
  container: HTMLElement,
  choose: (kind: LoadoutKind) => void,
): LoadoutPicker {
  return {
    show(kinds, chosen) {
      const areTiles = kinds.length > MOST_CARDS;
      container.classList.toggle('tiled', areTiles);
      container.replaceChildren(
        ...(areTiles
          ? createTiles(kinds, chosen, choose)
          : kinds.map((kind) => createCard(kind, kind === chosen, choose))),
      );
    },
  };
}
