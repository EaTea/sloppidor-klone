/**
 * Short-lived visual reactions to game events. They belong to drawing, not to
 * the game state: they never change how a run plays. Pure, so unit tested.
 */
import type { GameEvent } from '../rules/game';

/** How fast the recoil dies away: fully gone in a ninth of a second. */
const RECOIL_FADE_PER_SECOND = 9;

/** The effects currently showing. Changed in place. */
export interface Effects {
  /** 1 just after a shot, fading to 0. */
  recoil: number;
}

/** No effects showing. */
export function createEffects(): Effects {
  return { recoil: 0 };
}

/**
 * Moves effects on by one step: fades the old ones, then starts new ones for
 * that step's events. Called by src/main.ts after each `advanceGame`.
 */
export function updateEffects(
  effects: Effects,
  events: readonly GameEvent[],
  secondsPassed: number,
): void {
  effects.recoil = Math.max(0, effects.recoil - secondsPassed * RECOIL_FADE_PER_SECOND);

  for (const event of events) {
    switch (event.type) {
      case 'shotFired':
        effects.recoil = 1;
        break;
    }
  }
}
