/**
 * The loadout choice on the title and game over panels: one radio button for
 * each free loadout, drawn as a card. Native radio buttons, so arrow keys, focus
 * and screen readers work as anywhere else. Built from `FREE_LOADOUTS`, so a
 * loadout added there needs no change here or in index.html. Those bought with
 * bones are not offered yet. Styled in styles/panel.css.
 */
import { drawWeaponIcon } from '../drawing/heldWeapons';
import { FREE_LOADOUTS, LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { WEAPONS, type WeaponKind } from '../rules/weapons';

/** The size of a weapon's picture on a card, in CSS pixels. */
const PICTURE_WIDTH = 64;
const PICTURE_HEIGHT = 36;

/** Sharp enough for any screen; the pictures are tiny and drawn once. */
const PICTURE_PIXEL_RATIO = 3;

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

/** One card: a label around its radio button, so all of it can be pressed. */
function createCard(
  kind: LoadoutKind,
  isChosen: boolean,
  choose: (kind: LoadoutKind) => void,
): HTMLLabelElement {
  const loadout = LOADOUTS[kind];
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

  const words = createElement('span', 'loadout-words');
  // The spaces keep the words apart when a screen reader joins them up.
  words.append(
    createElement('b', 'loadout-name', loadout.name),
    ' ',
    createElement('span', 'loadout-weapon', WEAPONS[loadout.weapon].name),
    ' ',
    createElement('span', 'loadout-perk', `+ ${loadout.perk}`),
    ' ',
    createElement('span', 'loadout-drawback', `− ${loadout.drawback}`),
  );

  const card = createElement('span', 'loadout-card');
  card.append(createPicture(loadout.weapon), words);
  label.append(radio, card);
  return label;
}

/**
 * Fills the page's empty `#loadout-cards` with the choices, `chosen` selected,
 * and calls `choose` whenever the player picks another. Called once by
 * src/main.ts.
 */
export function createLoadoutPicker(
  cards: HTMLElement,
  chosen: LoadoutKind,
  choose: (kind: LoadoutKind) => void,
): void {
  cards.append(...FREE_LOADOUTS.map((kind) => createCard(kind, kind === chosen, choose)));
}
