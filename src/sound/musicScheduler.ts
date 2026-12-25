/**
 * Keeps the music in time. Frames are uneven, so notes are handed to the player
 * a little ahead of when they sound, stamped with a time on the audio clock:
 *
 *   now                     now + LOOKAHEAD
 *    |======= scheduled =========|.......... not yet ..........
 *
 * It takes its clock from outside, so tests can use one of their own.
 */
import { notesForStep, STEP_SECONDS, type Intensity, type Note } from './music';

/** How far ahead notes are scheduled: longer than a slow frame. */
export const LOOKAHEAD_SECONDS = 0.2;
/** The gap before the first note after silence or a stall. */
export const START_DELAY_SECONDS = 0.05;

export interface MusicScheduler {
  /** Schedules what is due. Called every frame by gameSound.ts. */
  advance: (intensity: Intensity) => void;
  /** Back to the start of the loop, for a new run. */
  restart: () => void;
}

/**
 * Makes a scheduler over a clock (seconds) and a way to play a note at a time on
 * that clock. A pause keeps the place in the loop.
 */
export function createMusicScheduler(
  now: () => number,
  play: (note: Note, atSeconds: number) => void,
): MusicScheduler {
  let step = 0;
  /** When the next step sounds; null while silent. */
  let nextAt: number | null = null;

  return {
    advance(intensity) {
      if (intensity === 'none' || intensity === 'paused') {
        nextAt = null;
        return;
      }
      const present = now();
      // After a stall, carry on from now; playing the missed notes at once would blare.
      if (nextAt === null || nextAt < present) {
        nextAt = present + START_DELAY_SECONDS;
      }
      while (nextAt < present + LOOKAHEAD_SECONDS) {
        for (const note of notesForStep(step, intensity)) {
          play(note, nextAt);
        }
        step += 1;
        nextAt += STEP_SECONDS;
      }
    },
    restart() {
      step = 0;
      nextAt = null;
    },
  };
}
