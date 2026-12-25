/**
 * The music: our own loop in D minor, 16 bars long, built from layers that come
 * in as the run gets harder. Pure: asked what starts on a given sixteenth, it
 * answers; musicScheduler.ts asks in time and soundPlayer.ts plays.
 *
 *   intensity:   early        later                    boss
 *   layers:      kick, bass   + snare, hats, lead      + drone, busier drums
 */
import type { Screen } from '../app/flow';

/** How hard the music works; `none` and `paused` are silence. */
export type Intensity = 'none' | 'early' | 'later' | 'boss' | 'paused';

export type Instrument = 'kick' | 'snare' | 'hat' | 'bass' | 'lead' | 'drone';

/** One note that starts on a step. */
export interface Note {
  instrument: Instrument;
  /** MIDI note number (69 is A at 440 Hz); drums ignore it. */
  midi: number;
  /** How long it lasts, in sixteenths. */
  steps: number;
  /** 0 to 1, on top of the instrument's own level. */
  volume: number;
}

export const BEATS_PER_MINUTE = 112;
/** One sixteenth note, the grid everything sits on. */
export const STEP_SECONDS = 60 / BEATS_PER_MINUTE / 4;
export const STEPS_PER_BAR = 16;
export const LOOP_BARS = 16;

/** The wave from which the fuller music plays. */
export const LATER_WAVE = 6;

/** The bass note (MIDI) under each bar: two halves of eight that differ. */
const ROOTS = [38, 38, 34, 36, 38, 38, 43, 45, 34, 41, 43, 38, 34, 36, 45, 45];

/** Bass rhythm over a bar: sixteenth and semitones above the root. */
const BASS_LINES: readonly (readonly [number, number])[][] = [
  [[0, 0], [3, 0], [6, 12], [8, 0], [11, 0], [14, 7]],
  [[0, 0], [2, 0], [6, 7], [8, 12], [11, 0], [14, 10]],
];

/**
 * The lead's short figures, by bar: sixteenth, MIDI note, length. Most bars have
 * none, which keeps it from wearing thin over many runs.
 */
const LEAD: Readonly<Record<number, readonly (readonly [number, number, number])[]>> = {
  1: [[6, 69, 2], [8, 74, 3], [14, 72, 2]],
  3: [[0, 67, 3], [4, 64, 2], [10, 62, 4]],
  5: [[6, 69, 2], [8, 77, 2], [11, 76, 3]],
  7: [[2, 73, 2], [4, 76, 2], [8, 69, 6]],
  9: [[0, 72, 2], [3, 69, 2], [6, 65, 6]],
  11: [[4, 62, 2], [6, 65, 2], [8, 69, 2], [12, 74, 4]],
  13: [[0, 76, 3], [6, 72, 2], [10, 67, 4]],
  15: [[0, 73, 2], [4, 69, 2], [8, 64, 2], [10, 73, 2], [12, 76, 4]],
};

/** Which music goes with what is on the screen. Used by gameSound.ts. */
export function intensityOf(
  screen: Screen,
  waveNumber: number,
  hasBoss: boolean,
  isCelebrating: boolean,
): Intensity {
  if (screen === 'paused') {
    return 'paused';
  }
  // The final boss's fall is left to be heard on its own.
  if (screen !== 'playing' || isCelebrating) {
    return 'none';
  }
  if (hasBoss) {
    return 'boss';
  }
  return waveNumber >= LATER_WAVE ? 'later' : 'early';
}

/**
 * The notes starting on a sixteenth, counted from the start of the loop (any
 * whole number; it wraps).
 */
export function notesForStep(step: number, intensity: Intensity): Note[] {
  if (intensity === 'none' || intensity === 'paused') {
    return [];
  }

  const bar = Math.floor(step / STEPS_PER_BAR) % LOOP_BARS;
  const beat = step % STEPS_PER_BAR;
  const root = ROOTS[bar]!;
  const isBoss = intensity === 'boss';
  const notes: Note[] = [];
  const add = (instrument: Instrument, midi = 0, steps = 1, volume = 1): void => {
    notes.push({ instrument, midi, steps, volume });
  };

  // Drums: a steady pulse with a skip at the end of every other bar.
  if (beat === 0 || beat === 8 || (beat === 11 && bar % 2 === 1) || (isBoss && beat === 6)) {
    add('kick');
  }
  for (const [at, semitones] of BASS_LINES[bar % 4 === 3 ? 1 : 0]!) {
    if (at === beat) {
      add('bass', root + semitones, 2);
    }
  }
  if (intensity === 'early') {
    return notes;
  }

  if (beat === 4 || beat === 12 || (isBoss && bar % 4 === 3 && beat === 15)) {
    add('snare');
  }
  if (beat % (isBoss ? 2 : 4) === 2 || (isBoss && beat === 13)) {
    add('hat', 0, 1, beat % 4 === 2 ? 1 : 0.6);
  }
  for (const [at, midi, steps] of LEAD[bar] ?? []) {
    if (at === beat) {
      add('lead', midi, steps);
    }
  }
  if (isBoss && beat === 0) {
    // A low fifth held under the bar.
    add('drone', root + 19, STEPS_PER_BAR);
  }
  return notes;
}
