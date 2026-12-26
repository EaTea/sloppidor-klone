/**
 * The panel over the game on the title, paused, game over and unlock screens.
 * Plain HTML, so it is read by assistive technology. Styled in styles/panel.css,
 * which shows and hides things by the `data-screen` attribute on the body.
 */
import { isUnlocks, type Screen } from './flow';
import type { PanelText } from './panelText';

/** The id in index.html of each element used here or by flowListeners.ts. */
const ELEMENT_IDS = {
  panel: 'panel',
  title: 'panel-title',
  message: 'panel-message',
  best: 'panel-best',
  bones: 'panel-bones',
  button: 'panel-button',
  unlocksButton: 'unlocks-button',
  backButton: 'back-button',
  unlocks: 'unlocks',
  unlockList: 'unlock-list',
  unlockNews: 'unlock-news',
  loadouts: 'loadouts',
  loadoutCards: 'loadout-cards',
  weaponNote: 'weapon-note',
  pauseButton: 'pause',
} as const;

/** The page elements of the panel, and the Pause button that opens it. */
export type PanelElements = Record<keyof typeof ELEMENT_IDS, HTMLElement>;

/** Finds the panel's elements. Called once by src/main.ts. */
export function findPanelElements(page: Document): PanelElements {
  const found = Object.entries(ELEMENT_IDS).map(([name, id]) => {
    const element = page.getElementById(id);
    if (!element) {
      throw new Error(`index.html is missing the #${id} element.`);
    }
    return [name, element] as const;
  });

  return Object.fromEntries(found) as PanelElements;
}

/**
 * Opens the screen's panel with its words and puts the focus on its button, so
 * Enter or Space continues (on the unlock screen, on Back, so that they buy
 * nothing); or closes it, when `text` is null.
 *
 * `weaponNote` is null in the usual case. When the address asks for a weapon to
 * try, it says so and takes the loadout choice's place.
 */
export function showScreen(
  elements: PanelElements,
  screen: Screen,
  text: PanelText | null,
  weaponNote: string | null = null,
): void {
  document.body.dataset['screen'] = screen;
  elements.panel.hidden = text === null;
  if (!text) {
    // Leave nothing focused, or Space could press a button by accident.
    (document.activeElement as HTMLElement | null)?.blur();
    return;
  }

  elements.title.textContent = text.title;
  elements.message.textContent = text.message;
  elements.best.textContent = text.best;
  elements.best.hidden = text.best === '';
  elements.bones.textContent = text.bones;
  elements.bones.hidden = text.bones === '';
  elements.button.textContent = text.button;
  elements.button.hidden = text.button === '';
  elements.unlocksButton.hidden = !text.offersUnlocks;
  elements.backButton.hidden = !isUnlocks(screen);
  elements.unlocks.hidden = !isUnlocks(screen);
  elements.loadouts.hidden = !text.offersLoadouts || weaponNote !== null;
  elements.weaponNote.hidden = !text.offersLoadouts || weaponNote === null;
  elements.weaponNote.textContent = weaponNote;
  // The dialog is named by the page's heading on the title screen.
  elements.panel.setAttribute(
    'aria-labelledby',
    screen === 'title' ? 'page-title' : ELEMENT_IDS.title,
  );
  const main = isUnlocks(screen) ? elements.backButton : elements.button;
  main.focus({ preventScroll: true });
}
