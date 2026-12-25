/**
 * The bones that fly from a dead demon to the hero (made by effects.ts). Each is
 * a small cartoon bone, which no shot or bit of a burst looks like:
 *
 *        oo          oo        two knobs at each end of a shaft, pale with a
 *        ============          dark edge, so that it shows on any floor and
 *        oo          oo        among other pale marks
 *
 * It flies on screen rather than in the corridor, in a slight arc from where the
 * demon died to the chest of the hero as drawn now, so that it follows a hero on
 * the move. renderer.ts draws these under the enemy shots, never over them.
 */
import { clamp } from '../rules/world';
import { BONE, INK } from './colours';
import { BONE_TRAVEL_SECONDS, type BoneFlight } from './effects';
import { project, type View } from './projection';

/** Heights above the floor that a bone leaves from, and arrives at on the hero. */
const START_HEIGHT = 0.15;
const CHEST_HEIGHT = 0.2;
/** A bone's length beside the hero, as a fraction of the corridor's half width. */
const LENGTH = 0.125;
/** The shortest a far one is drawn, in CSS pixels, so it still reads as a bone. */
const SHORTEST = 15;
/** How high the arc rises, as a fraction of the half width. */
const LIFT = 0.12;
/** The last part of the way, over which a bone shrinks into the hero. */
const SHRINKS_FROM = 0.8;

/** Where and how one bone is drawn, in CSS pixels and radians. */
export interface BonePose {
  x: number;
  y: number;
  length: number;
  angle: number;
}

/** Where a bone is now, on its way to a hero standing at `heroX`. */
export function bonePoseOf(view: View, flight: Readonly<BoneFlight>, heroX: number): BonePose {
  // It waits where the demon died until it has only the travelling time left.
  const gone = clamp(1 - flight.secondsLeft / BONE_TRAVEL_SECONDS, 0, 1);
  // Slow to set off and then faster, as if drawn in.
  const way = gone * (0.25 + 0.75 * gone);
  const bulge = Math.sin(way * Math.PI) * view.halfWidth;

  const from = project(view, flight.x, flight.distance, START_HEIGHT);
  const to = project(view, heroX, 0, CHEST_HEIGHT);
  const scale = from.scale + (to.scale - from.scale) * way;
  const shrink = 1 - 0.5 * clamp((way - SHRINKS_FROM) / (1 - SHRINKS_FROM), 0, 1);

  return {
    // Those still waiting are already a little apart, by their bows.
    x:
      from.x +
      (to.x - from.x) * way +
      bulge * flight.bow +
      flight.bow * view.halfWidth * 0.2 * (1 - way),
    y: from.y + (to.y - from.y) * way - bulge * LIFT,
    length: Math.max(SHORTEST, view.halfWidth * LENGTH * scale) * shrink,
    angle: flight.bow * 12 + way * (flight.bow < 0 ? -4 : 4),
  };
}

/**
 * Draws one bone as a single shape, stroked dark and then filled pale over it,
 * which leaves the edge showing only round the outside.
 */
function drawBone(context: CanvasRenderingContext2D, { x, y, length, angle }: BonePose): void {
  const knob = length * 0.15;
  const end = length / 2 - knob;
  const halfShaft = length * 0.09;

  context.save();
  context.translate(x, y);
  context.rotate(angle);

  context.beginPath();
  // The shaft, wound the same way as the knobs so that the fill has no holes.
  context.moveTo(-end, -halfShaft);
  context.lineTo(end, -halfShaft);
  context.lineTo(end, halfShaft);
  context.lineTo(-end, halfShaft);
  context.closePath();
  for (const along of [-end, end]) {
    for (const aside of [-knob * 0.8, knob * 0.8]) {
      context.moveTo(along + knob, aside);
      context.arc(along, aside, knob, 0, Math.PI * 2);
    }
  }
  context.lineWidth = Math.max(2.5, length * 0.16);
  context.stroke();
  context.fill();

  context.restore();
}

/**
 * Draws every flying bone. None for people who ask for less motion (`calm`): the
 * count under the wave tells them what they got.
 */
export function drawBoneFlights(
  context: CanvasRenderingContext2D,
  view: View,
  flights: readonly BoneFlight[],
  heroX: number,
  calm: boolean,
): void {
  if (calm) {
    return;
  }

  context.lineJoin = 'round';
  context.strokeStyle = INK;
  context.fillStyle = BONE;
  for (const flight of flights) {
    drawBone(context, bonePoseOf(view, flight, heroX));
  }
}
