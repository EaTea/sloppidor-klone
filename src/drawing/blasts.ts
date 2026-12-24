/**
 * The marks left by bursts and jumps (made and aged by effects.ts). Each only
 * fades, never blinks, and under reduced motion a burst does not grow either.
 */
import { BURST_STRETCH } from '../rules/weapons/fireFlask';
import { ARC_SECONDS, BLAST_SECONDS, type Arc, type Blast } from './effects';
import { BONE, FIRE, TEAL } from './colours';
import { project, type View } from './projection';
import { fillPolygon } from './shapes';

/** Points round a burst's edge. */
const EDGE_POINTS = 20;
/** Height above the floor of a jump's arc, about a demon's chest. */
const ARC_HEIGHT = 0.25;
/**
 * Kinks of an arc, at these fractions of the way along. Each moves it sideways
 * and up or down, so that it is jagged whichever way the jump goes.
 */
const KINKS = [
  [0, 0],
  [0.25, 0.08],
  [0.5, -0.07],
  [0.75, 0.06],
  [1, 0],
] as const;

/** Draws each burst as the patch of floor it reaches, under demons' feet. */
export function drawBlasts(
  context: CanvasRenderingContext2D,
  view: View,
  blasts: readonly Blast[],
  calm: boolean,
): void {
  for (const blast of blasts) {
    const left = blast.secondsLeft / BLAST_SECONDS;
    // Spreads out in the first third of its life.
    const spread = calm ? 1 : Math.min(1, 0.5 + (1 - left) * 1.5);
    const radius = blast.radius * spread;
    const corners = Array.from({ length: EDGE_POINTS }, (_unused, index) => {
      const angle = (index / EDGE_POINTS) * Math.PI * 2;
      const distance = blast.distance + Math.sin(angle) * radius * BURST_STRETCH;

      return project(view, blast.x + Math.cos(angle) * radius, Math.max(0, distance));
    });

    context.globalAlpha = left * 0.75;
    fillPolygon(context, FIRE, corners);
    context.globalAlpha = left;
    context.strokeStyle = BONE;
    context.lineWidth = Math.max(1.5, view.halfWidth * 0.012);
    context.beginPath();
    for (const corner of corners) {
      context.lineTo(corner.x, corner.y);
    }
    context.closePath();
    context.stroke();
  }
  context.globalAlpha = 1;
}

/** Draws each jump as a jagged line from one demon to the next. */
export function drawArcs(
  context: CanvasRenderingContext2D,
  view: View,
  arcs: readonly Arc[],
): void {
  for (const arc of arcs) {
    const points = KINKS.map(([part, kink]) =>
      project(
        view,
        arc.from.x + (arc.to.x - arc.from.x) * part + kink,
        arc.from.distance + (arc.to.distance - arc.from.distance) * part,
        ARC_HEIGHT + kink * 2,
      ),
    );

    context.globalAlpha = Math.min(1, (arc.secondsLeft / ARC_SECONDS) * 1.5);
    // With a smallest width, since most jumps are far off, where they would
    // otherwise be too thin to see.
    for (const [colour, width, smallest] of [
      ['#1c0509', 0.04, 5],
      [TEAL, 0.022, 3],
      [BONE, 0.008, 1],
    ] as const) {
      context.strokeStyle = colour;
      context.lineWidth = Math.max(smallest, view.halfWidth * width * points[0]!.scale);
      context.beginPath();
      for (const point of points) {
        context.lineTo(point.x, point.y);
      }
      context.stroke();
    }
  }
  context.globalAlpha = 1;
}
