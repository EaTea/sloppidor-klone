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
 *
 * The unlock screen is two screens, so that it knows where to go back to:
 *
 *   [title] <--openUnlocks / closeUnlocks--> [titleUnlocks]
 *   [over]  <--openUnlocks / closeUnlocks--> [overUnlocks]
 */

/** A panel is open on every screen but `playing`. */
export type Screen = 'title' | 'playing' | 'paused' | 'over' | 'titleUnlocks' | 'overUnlocks';

/**
 * `pressButton` is the panel's one button; `togglePause` is Escape or P;
 * `pause` is the Pause button, losing focus or hiding the tab, and never resumes.
 * `openUnlocks` is the Unlocks button; `closeUnlocks` is Back or Escape.
 */
export type FlowAction =
  | 'pressButton'
  | 'togglePause'
  | 'pause'
  | 'runEnded'
  | 'openUnlocks'
  | 'closeUnlocks';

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
  title: {
    pressButton: NEW_RUN,
    openUnlocks: { screen: 'titleUnlocks', startsNewRun: false },
  },
  playing: {
    togglePause: PAUSE,
    pause: PAUSE,
    runEnded: { screen: 'over', startsNewRun: false },
  },
  paused: { pressButton: RESUME, togglePause: RESUME },
  over: {
    pressButton: NEW_RUN,
    openUnlocks: { screen: 'overUnlocks', startsNewRun: false },
  },
  // No `pressButton`: nothing here may start a run by accident.
  titleUnlocks: { closeUnlocks: { screen: 'title', startsNewRun: false } },
  overUnlocks: { closeUnlocks: { screen: 'over', startsNewRun: false } },
};

/** True on the unlock screen, wherever it was opened from. */
export function isUnlocks(screen: Screen): boolean {
  return screen === 'titleUnlocks' || screen === 'overUnlocks';
}

/**
 * The screen itself, or for the unlock screen the one it was opened from, which
 * what goes on behind the panel follows (see src/main.ts).
 */
export function screenBehind(screen: Screen): Screen {
  if (screen === 'titleUnlocks') {
    return 'title';
  }
  return screen === 'overUnlocks' ? 'over' : screen;
}

/** What an action does on a screen; null if it does nothing there. */
export function transition(screen: Screen, action: FlowAction): ScreenChange | null {
  return CHANGES[screen][action] ?? null;
}
