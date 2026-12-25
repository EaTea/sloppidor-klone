/** The words that float up from the hero when a gate is taken (made by effects.ts). */
import { BONE, INK } from './colours';
import { BOSS_NAME_SECONDS, NOTE_SECONDS, type Note } from './effects';
import { DISPLAY_FONT } from './fonts';
import { project, type View } from './projection';

/** Gap kept between a note and the sides of the screen, in CSS pixels. */
const EDGE_GAP = 6;

/** The size of a note's words: a boss's name is much the larger. */
function fontOf(view: View, note: Readonly<Note>): string {
  const size = note.isTitle
    ? Math.max(34, view.halfWidth * 0.22)
    : Math.max(27, view.halfWidth * 0.16);

  return `700 ${size}px ${DISPLAY_FONT}`;
}

/**
 * Draws every note above where the hero was, kept wholly on screen; a boss's
 * name goes higher, between the far end and the hero. `calm` holds them still
 * for people who ask for less motion.
 */
export function drawNotes(
  context: CanvasRenderingContext2D,
  view: View,
  notes: readonly Note[],
  calm: boolean,
): void {
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.lineJoin = 'round';
  context.lineWidth = 5;
  context.strokeStyle = INK;
  context.fillStyle = BONE;

  for (const note of notes) {
    context.font = fontOf(view, note);
    const age = calm ? 0 : (note.isTitle ? BOSS_NAME_SECONDS : NOTE_SECONDS) - note.secondsLeft;
    const halfTextWidth = context.measureText(note.text).width / 2 + EDGE_GAP;
    const overHero = project(view, note.x, 0).x;
    const x = Math.max(halfTextWidth, Math.min(view.width - halfTextWidth, overHero));
    const y = note.isTitle
      ? view.heroY - (view.heroY - view.horizonY) * 0.3 - age * view.halfWidth * 0.08
      : view.heroY - view.halfWidth * (0.62 + age * 0.2);

    context.strokeText(note.text, x, y);
    context.fillText(note.text, x, y);
  }
}
