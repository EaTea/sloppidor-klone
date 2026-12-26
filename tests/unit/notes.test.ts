import { describe, expect, it } from 'vitest';
import type { Note } from '../../src/drawing/effects';
import { drawNotes } from '../../src/drawing/notes';
import { computeView } from '../../src/drawing/projection';
import { recordCalls } from './recordingCanvas';

/** The height each note's words are filled at, with motion held still. */
function heightsOf(notes: Note[]): number[] {
  const { calls } = recordCalls((context) => drawNotes(context, computeView(390, 700), notes, true));

  return calls.filter((call) => call.name === 'fillText').map((call) => call.values[2] as number);
}

describe('drawNotes', () => {
  const gate = { text: '+24% fire rate', x: 0, secondsLeft: 0.5 };
  const breath = { text: 'Second breath', x: 0, secondsLeft: 1 };

  // Seen by someone who asks for less motion: nothing else would part them.
  it('puts an older note a line above a newer one, rather than on top of it', () => {
    const [alone] = heightsOf([breath]);
    const [older, newer] = heightsOf([gate, breath]);

    expect(newer).toBe(alone);
    expect(older).toBeLessThan(alone! - 30);
  });

  it('gives a boss name, which has its own place, no line among them', () => {
    const title = { text: 'The Bulwark', x: 0, secondsLeft: 1, isTitle: true };

    expect(heightsOf([gate, title])[0]).toBe(heightsOf([gate])[0]);
  });
});
