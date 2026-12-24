/** The words that float up from the hero when a gate is taken (made by effects.ts). */
import { BONE, INK } from './colours';
import { NOTE_SECONDS, type Note } from './effects';
import { project, type View } from './projection';

/** Gap kept between a note and the sides of the screen, in CSS pixels. */
const EDGE_GAP = 6;

/**
 * Draws every note above where the hero was, kept wholly on screen. `calm`
 * holds them still for people who ask for less motion.
 */
export function drawNotes(
  context: CanvasRenderingContext2D,
  view: View,
  notes: readonly Note[],
  calm: boolean,
): void {
  context.font = `bold ${Math.max(24, view.halfWidth * 0.14)}px Georgia, serif`;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  context.lineWidth = 5;
  context.strokeStyle = INK;
  context.fillStyle = BONE;

  for (const note of notes) {
    const age = calm ? 0 : NOTE_SECONDS - note.secondsLeft;
    const halfTextWidth = context.measureText(note.text).width / 2 + EDGE_GAP;
    const overHero = project(view, note.x, 0).x;
    const x = Math.max(halfTextWidth, Math.min(view.width - halfTextWidth, overHero));
    const y = view.heroY - view.halfWidth * (0.62 + age * 0.2);

    context.strokeText(note.text, x, y);
    context.fillText(note.text, x, y);
  }
}
