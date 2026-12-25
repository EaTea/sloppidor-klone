import { describe, expect, it } from 'vitest';
import {
  intensityOf,
  LATER_WAVE,
  LOOP_BARS,
  notesForStep,
  STEPS_PER_BAR,
  type Intensity,
} from '../../src/sound/music';

const LOOP_STEPS = LOOP_BARS * STEPS_PER_BAR;

/** A whole loop's notes, step by step. */
function loop(intensity: Intensity): string[] {
  return Array.from({ length: LOOP_STEPS }, (_unused, step) =>
    JSON.stringify(notesForStep(step, intensity)),
  );
}

describe('notesForStep', () => {
  it('is silent with no run or a paused one', () => {
    for (const intensity of ['none', 'paused'] as const) {
      expect(loop(intensity).every((notes) => notes === '[]')).toBe(true);
    }
  });

  it('adds layers as the run gets harder', () => {
    const instruments = (intensity: Intensity): string[] =>
      [...new Set(loop(intensity).flatMap((text) => JSON.parse(text) as { instrument: string }[]).map(
        (note) => note.instrument,
      ))].sort();

    expect(instruments('early')).toEqual(['bass', 'kick']);
    expect(instruments('later')).toEqual(['bass', 'hat', 'kick', 'lead', 'snare']);
    expect(instruments('boss')).toEqual(['bass', 'drone', 'hat', 'kick', 'lead', 'snare']);
  });

  it.each(['early', 'later', 'boss'] as const)(
    'does not repeat before 16 bars at %s',
    (intensity) => {
      const notes = loop(intensity);

      expect(LOOP_BARS).toBeGreaterThanOrEqual(16);
      for (let bars = 1; bars < LOOP_BARS; bars += 1) {
        const shift = bars * STEPS_PER_BAR;
        expect(notes.some((step, index) => step !== notes[(index + shift) % LOOP_STEPS])).toBe(true);
      }
      expect(notesForStep(LOOP_STEPS + 5, intensity)).toEqual(notesForStep(5, intensity));
    },
  );
});

describe('intensityOf', () => {
  it('goes by the screen, the wave and a boss', () => {
    expect(intensityOf('title', 0, false, false)).toBe('none');
    expect(intensityOf('over', 20, false, false)).toBe('none');
    expect(intensityOf('paused', 3, true, false)).toBe('paused');
    expect(intensityOf('playing', LATER_WAVE - 1, false, false)).toBe('early');
    expect(intensityOf('playing', LATER_WAVE, false, false)).toBe('later');
    expect(intensityOf('playing', 2, true, false)).toBe('boss');
    expect(intensityOf('playing', 30, false, true)).toBe('none');
  });
});
