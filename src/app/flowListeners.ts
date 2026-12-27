/**
 * Wires the things that change screens (the buttons, Enter on a loadout,
 * Escape and P, and the window losing attention) to the flow. The end of a run
 * comes from the rules instead, through src/main.ts.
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

/** How long after the unlock screen opens, closes or sells presses are ignored. */
const SWAP_SETTLE_MS = 400;

/**
 * The Unlocks and Back buttons, which swap one panel for another.
 *
 * Unlike `listenForPress` they act on `click` only. A finger acted on as it
 * lifts would be followed by its click, landing on whatever had appeared under
 * it: after Back, perhaps "Run again", and on the unlock screen a buy button.
 * The same goes for the second of a double tap, so for a moment after a swap
 * presses by finger or mouse (not by keyboard) are swallowed on the whole panel.
 *
 * And after a buy button, whose place a relic's carry button or a vow's take
 * button takes: the second tap would put down what the first had just paid for.
 * Those buttons themselves start no such pause, so that several can be pressed
 * quickly.
 */
function listenForUnlockSwaps(
  elements: PanelElements,
  dispatch: (action: FlowAction) => void,
): void {
  let swappedAtMs = -Infinity;
  const isSettling = () => performance.now() - swappedAtMs < SWAP_SETTLE_MS;
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  // Capturing, so as to get there before the buttons' own listeners.
  elements.panel.addEventListener(
    'click',
    (event) => {
      // A click made by Enter or Space counts no presses of a mouse or finger.
      if (event.detail > 0 && isSettling()) {
        swallow(event);
      }
    },
    true,
  );
  elements.panel.addEventListener(
    'pointerup',
    (event) => {
      if (isSettling()) {
        swallow(event);
      }
    },
    true,
  );

  const swap = (action: FlowAction) => () => {
    swappedAtMs = performance.now();
    dispatch(action);
  };
  elements.unlocksButton.addEventListener('click', swap('openUnlocks'));
  elements.backButton.addEventListener('click', swap('closeUnlocks'));
  elements.unlockList.addEventListener('click', (event) => {
    const pressed = event.target instanceof Element ? event.target.closest('button') : null;

    // Only carry and take buttons say whether they are pressed in.
    if (pressed && !pressed.hasAttribute('aria-pressed')) {
      swappedAtMs = performance.now();
    }
  });
}

/** Starts listening. Called once by src/main.ts. */
export function listenForFlow(
  elements: PanelElements,
  dispatch: (action: FlowAction) => void,
): void {
  listenForUnlockSwaps(elements, dispatch);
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
    // Only Escape leaves the unlock screen; this does nothing anywhere else.
    if (key === 'Escape') {
      dispatch('closeUnlocks');
    }
  });

  window.addEventListener('blur', () => dispatch('pause'));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      dispatch('pause');
    }
  });
}
