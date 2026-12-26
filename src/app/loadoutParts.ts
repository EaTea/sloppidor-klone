/**
 * The pieces a loadout is shown with, shared by the loadout choice
 * (loadoutPicker.ts) and the unlock screen (unlockPanel.ts), so that both look
 * alike.
 */
import { drawWeaponIcon } from '../drawing/heldWeapons';
import { LOADOUTS, type LoadoutKind } from '../rules/loadouts';
import { WEAPONS, type WeaponKind } from '../rules/weapons';

/** The size of a weapon's picture on a card, in CSS pixels. */
const PICTURE_WIDTH = 64;
const PICTURE_HEIGHT = 36;

/** Sharp enough for any screen; the pictures are tiny and drawn once. */
const PICTURE_PIXEL_RATIO = 3;

/** An element with a class and, perhaps, words. */
export function createElement(tag: string, className: string, words = ''): HTMLElement {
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
export function createPicture(weapon: WeaponKind): HTMLImageElement {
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
export function createDetails(kind: LoadoutKind): HTMLElement[] {
  const loadout = LOADOUTS[kind];

  return [
    createElement('span', 'loadout-weapon', WEAPONS[loadout.weapon].name),
    createElement('span', 'loadout-perk', `+ ${loadout.perk}`),
    createElement('span', 'loadout-drawback', `− ${loadout.drawback}`),
  ];
}

/** Puts spaces between elements, so that a screen reader keeps their words apart. */
export function spaced(elements: HTMLElement[]): (HTMLElement | string)[] {
  return elements.flatMap((element, index) => (index === 0 ? [element] : [' ', element]));
}
