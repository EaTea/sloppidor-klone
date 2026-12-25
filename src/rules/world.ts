/**
 * The shape of the game world and the fixed step it moves in. Shared by the
 * rules, by input (to keep targets inside the corridor) and by drawing.
 *
 *            distance = FAR_DISTANCE  (far end, shots disappear)
 *              +-----------+
 *              |           |
 *              |     ^     |   distance grows away from the hero
 *              |     |     |
 *              |  ---H---  |   distance = 0, the hero's line
 *              +-----------+
 *           x = -1       x = +1
 *         (left wall)  (right wall)
 */

/** Length of one rules step, in seconds. */
export const TICK_SECONDS = 1 / 60;

/**
 * Slack for comparing times. Adding up sixtieths of a second leaves rounding
 * crumbs, which must not delay a shot or a demon's action by a whole step.
 */
export const TIME_TOLERANCE_SECONDS = 1e-9;

/** Distance from the hero's line to the far end of the corridor. */
export const FAR_DISTANCE = 40;

/** The hero cannot go further than this from the middle, so never clips a wall. */
export const HERO_MAX_X = 0.9;

/** Demons appear no nearer the walls than this, whatever brings them. */
export const DEMON_MAX_X = 0.88;

/** The fastest the hero slides sideways, in world units a second. */
export const HERO_MAX_SPEED = 3.6;

/**
 * The health a run starts with, and the most the hero can have, unless its
 * loadout says otherwise (see loadouts.ts).
 */
export const HERO_MAX_HEALTH = 100;

/** Distance at which new shots appear: just in front of the hero. */
export const SHOT_START_DISTANCE = 0.5;

/** Sideways gap between the shots of one volley. */
export const SHOT_SPACING = 0.085;

/**
 * Keeps `value` between `lowest` and `highest`. Used wherever something must
 * stay inside the corridor or within a speed limit.
 */
export function clamp(value: number, lowest: number, highest: number): number {
  return Math.max(lowest, Math.min(highest, value));
}
