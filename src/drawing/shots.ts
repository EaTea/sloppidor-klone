/** Shots in flight: pale streaks with a dark edge, so they show on any floor. */
import type { Shot } from '../rules/weapons';
import { FAR_DISTANCE } from '../rules/world';
import { BONE } from './colours';
import { project, type View } from './projection';

/** Height above the floor that shots fly at, and the length of a streak. */
const SHOT_HEIGHT = 0.22;
const STREAK_LENGTH = 1.1;

/** Draws every shot. The dark edge is a wider line drawn underneath. */
export function drawShots(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly Shot[],
): void {
  const passes = [
    { colour: '#1c050988', width: 0.05 },
    { colour: BONE, width: 0.026 },
  ];
  context.lineCap = 'round';

  for (const pass of passes) {
    context.strokeStyle = pass.colour;

    for (const shot of shots) {
      const tail = project(view, shot.x, shot.distance, SHOT_HEIGHT);
      const tipDistance = Math.min(FAR_DISTANCE, shot.distance + STREAK_LENGTH);
      const tip = project(view, shot.x, tipDistance, SHOT_HEIGHT);

      context.lineWidth = Math.max(1, view.halfWidth * pass.width * tail.scale);
      context.beginPath();
      context.moveTo(tail.x, tail.y);
      context.lineTo(tip.x, tip.y);
      context.stroke();
    }
  }
}
