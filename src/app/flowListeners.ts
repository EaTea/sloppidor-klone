/**
 * Wires the things that change screens (the two buttons, Enter on a loadout,
 * Escape and P, and the window losing attention) to the flow. The end of a run comes from the rules
 * instead, through src/main.ts.
 */
import { normaliseKey } from '../input/conversions';
import type { FlowAction } from './flow';
import type { PanelElements } from './panel';

/**
 * Calls `onPress` when a button is pressed by mouse, keyboard or finger.
 *
 * A finger is also acted on as it lifts, because browsers send no click for a
 * second finger while the first is still down, and players keep a thumb down to
 * steer. A lone tap then sends a click as well, so pressing twice must be
 * harmless: `listenForFlow` only uses actions that do nothing the second time.
 */
function listenForPress(button: HTMLElement, onPress: () => void): void {
  button.addEventListener('click', onPress);
  button.addEventListener('pointerup', (event) => {
    // Sliding off a button before lifting means "never mind".
    const elementUnderFinger = document.elementFromPoint(event.clientX, event.clientY);

    if (event.pointerType === 'touch' && elementUnderFinger === button) {
      onPress();
    }
  });
}

/** Starts listening. Called once by src/main.ts. */
export function listenForFlow(
  elements: PanelElements,
  dispatch: (action: FlowAction) => void,
): void {
  listenForPress(elements.button, () => dispatch('pressButton'));
  // Not `togglePause`, which a tap's extra click would undo.
  listenForPress(elements.pauseButton, () => dispatch('pause'));

  // Radio buttons ignore Enter, but someone who has just picked a loadout expects
  // it to start the run, as it does from the button.
  elements.loadoutCards.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.repeat) {
      dispatch('pressButton');
    }
  });

  window.addEventListener('keydown', (event) => {
    // A held key must not flick between screens. This also stops a held Enter
    // from pressing each newly focused button in turn.
    if (event.repeat) {
      if (event.key === 'Enter') {
        event.preventDefault();
      }
      return;
    }
    // Leave browser shortcuts such as Ctrl+P alone.
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const key = normaliseKey(event.key);
    if (key === 'Escape' || key === 'p') {
      dispatch('togglePause');
    }
  });

  window.addEventListener('blur', () => dispatch('pause'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      dispatch('pause');
    }
  });
}
