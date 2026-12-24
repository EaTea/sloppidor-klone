/**
 * Which screen the app is on, and what moves it to another. Pure, so it is unit
 * tested; src/main.ts holds the present screen.
 *
 *              pressButton (new run)
 *   [title] ------------------------> [playing] <---------------------+
 *                                      |  ^  |                        |
 *              togglePause, pause      |  |  | runEnded               |
 *                     +----------------+  |  |                        |
 *                     v                   |  v       pressButton      |
 *                  [paused] --------------+ [over] -------------------+
 *                       pressButton,                  (new run)
 *                       togglePause
 */

/** A panel is open on every screen but `playing`. */
export type Screen = 'title' | 'playing' | 'paused' | 'over';

/**
 * `pressButton` is the panel's one button; `togglePause` is the Pause button,
 * Escape or P; `pause` is losing focus or hiding the tab, which never resumes.
 */
export type FlowAction = 'pressButton' | 'togglePause' | 'pause' | 'runEnded';

/** Where an action leads. */
export interface ScreenChange {
  screen: Screen;
  /** True if a fresh run is to be made first. */
  startsNewRun: boolean;
}

const NEW_RUN: ScreenChange = { screen: 'playing', startsNewRun: true };
const RESUME: ScreenChange = { screen: 'playing', startsNewRun: false };
const PAUSE: ScreenChange = { screen: 'paused', startsNewRun: false };

/** Every action that does something, by the screen it is taken on. */
const CHANGES: Record<Screen, Partial<Record<FlowAction, ScreenChange>>> = {
  title: { pressButton: NEW_RUN },
  playing: {
    togglePause: PAUSE,
    pause: PAUSE,
    runEnded: { screen: 'over', startsNewRun: false },
  },
  paused: { pressButton: RESUME, togglePause: RESUME },
  over: { pressButton: NEW_RUN },
};

/** What an action does on a screen; null if it does nothing there. */
export function transition(screen: Screen, action: FlowAction): ScreenChange | null {
  return CHANGES[screen][action] ?? null;
}
