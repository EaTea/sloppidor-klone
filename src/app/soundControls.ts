/**
 * Wires the page to the sound: the mute button and M key, the presses and keys
 * after which a browser lets sound start, and hiding the tab.
 */
import { normaliseKey } from '../input/conversions';
import type { GameSound } from '../sound/gameSound';

/** A touch is followed by its own click within this long, if one comes at all. */
const CLICK_AFTER_TOUCH_MS = 700;

/** True if a press event is the second report of a touch already acted on. */
export function isEchoOfTouch(
  click: { timeStamp: number; detail: number },
  lastTouchAt: number,
): boolean {
  // A keyboard's click has no detail and is never an echo.
  return click.detail !== 0 && click.timeStamp - lastTouchAt < CLICK_AFTER_TOUCH_MS;
}

/**
 * Calls `onPress` once for each press of a toggle. A finger is acted on as it
 * lifts, because a second finger sends no click while a thumb is steering; a
 * lone tap then sends a click as well, which would undo a plain toggle, so that
 * click is ignored. (The buttons in flowListeners.ts need no such care.)
 */
function listenForToggle(button: HTMLElement, onPress: () => void): void {
  let lastTouchAt = -Infinity;

  button.addEventListener('pointerup', (event) => {
    const elementUnderFinger = document.elementFromPoint(event.clientX, event.clientY);

    if (event.pointerType === 'touch' && button.contains(elementUnderFinger)) {
      lastTouchAt = event.timeStamp;
      onPress();
    }
  });
  button.addEventListener('click', (event) => {
    if (!isEchoOfTouch(event, lastTouchAt)) {
      onPress();
    }
  });
  // A mouse press must not leave the focus here, or Space would mute mid-run.
  button.addEventListener('mousedown', (event) => event.preventDefault());
}

/** Starts listening and shows the present choice. Called once by src/main.ts. */
export function listenForSound(button: HTMLElement, sound: GameSound): void {
  const show = (): void => button.setAttribute('aria-pressed', String(sound.isOn()));
  const toggle = (): void => {
    sound.toggle();
    show();
  };
  show();
  listenForToggle(button, toggle);

  window.addEventListener('keydown', (event) => {
    // Leave browser shortcuts alone, and do not flicker while a key is held.
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (normaliseKey(event.key) === 'm') {
      toggle();
    }
  });

  // Browsers only let sound start during these. Heard first (capture), so that
  // the sound is ready for whatever the press does. Escape does not count.
  const unlock = (event: Event): void => {
    // Not every key counts (Escape and Shift do not), and starting audio
    // without one that does draws a console warning. Ask, where we can.
    const isAllowed = navigator.userActivation?.hasBeenActive ?? true;
    const isEscape = event instanceof KeyboardEvent && event.key === 'Escape';

    if (isAllowed && !isEscape) {
      sound.unlock();
    }
  };
  for (const type of ['mousedown', 'click', 'touchend', 'keydown']) {
    window.addEventListener(type, unlock, { capture: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      sound.hide();
    }
  });
}
