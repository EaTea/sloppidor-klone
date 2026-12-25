/**
 * Shots the demons spit: a spiked magenta glob with a dark edge, unlike any of
 * the hero's shots, growing as it nears. Its lane is marked on the floor, as wide
 * as the hero must get clear of. Nothing about them flickers or spins.
 */
import { HERO_HALF_WIDTH, type EnemyShot } from '../rules/enemyShots';
import { INK, VENOM } from './colours';
import { project, type ScreenPoint, type View } from './projection';
import { fillOval, fillPolygon } from './shapes';

/** Height above the floor that they fly at. */
const HEIGHT = 0.22;
const SPIKES = 8;

/**
 * The lane from each shot to the hero's line, on the floor. Called by
 * renderer.ts before the demons, so that they stand on it.
 */
export function drawEnemyShotLanes(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly EnemyShot[],
): void {
  for (const shot of shots) {
    const reach = shot.radius + HERO_HALF_WIDTH;
    const farLeft = project(view, shot.x - reach, shot.distance);
    const farRight = project(view, shot.x + reach, shot.distance);
    const nearLeft = project(view, shot.x - reach, 0);
    const nearRight = project(view, shot.x + reach, 0);

    fillPolygon(context, '#2a002866', [farLeft, farRight, nearRight, nearLeft]);
    context.strokeStyle = VENOM;
    context.lineWidth = Math.max(1, view.halfWidth * 0.012);
    for (const [far, near] of [[farLeft, nearLeft], [farRight, nearRight]] as const) {
      context.beginPath();
      context.moveTo(far.x, far.y);
      context.lineTo(near.x, near.y);
      context.stroke();
    }
  }
}

/** A star of `SPIKES` points about a centre. */
function spikedCorners(centre: ScreenPoint, radius: number): { x: number; y: number }[] {
  return Array.from({ length: SPIKES * 2 }, (_unused, index) => {
    const angle = (index / (SPIKES * 2)) * Math.PI * 2;
    const reach = index % 2 === 0 ? radius * 1.35 : radius * 0.95;

    return { x: centre.x + Math.cos(angle) * reach, y: centre.y + Math.sin(angle) * reach };
  });
}

/** Draws every demon's shot in flight, with its shadow. Called by renderer.ts. */
export function drawEnemyShots(
  context: CanvasRenderingContext2D,
  view: View,
  shots: readonly EnemyShot[],
): void {
  for (const shot of shots) {
    const centre = project(view, shot.x, shot.distance, HEIGHT);
    // Never too small to see, however far off.
    const radius = Math.max(4, view.halfWidth * shot.radius * 1.5 * centre.scale);
    const floor = project(view, shot.x, shot.distance);

    fillOval(context, '#1c0509aa', floor, radius * 1.2, radius * 0.45);
    fillPolygon(context, INK, spikedCorners(centre, radius * 1.35));
    fillPolygon(context, VENOM, spikedCorners(centre, radius));
    fillOval(context, '#ffe3f4', centre, radius * 0.4, radius * 0.4);
  }
}
