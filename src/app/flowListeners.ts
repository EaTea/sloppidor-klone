/**
 * Wires the things that change screens (the two buttons, Escape and P, and the
 * window losing attention) to the flow. The end of a run comes from the rules
 * instead, through src/main.ts.
 */
import { normaliseKey } from '../input/conversions';
import type { FlowAction } from './flow';
import type { PanelElements } from './panel';

/** Starts listening. Called once by src/main.ts. */
export function listenForFlow(
  elements: PanelElements,
  dispatch: (action: FlowAction) => void,
): void {
  elements.button.addEventListener('click', () => dispatch('pressButton'));
  elements.pauseButton.addEventListener('click', () => dispatch('togglePause'));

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
